"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  formatClockTimeInAppTimeZone,
  getDayRangeForInstantInAppTimeZone,
} from "@/lib/app-time";

export type ClockLookupState =
  | {
      status: "idle";
      message: "";
      employee?: never;
    }
  | {
      status: "success";
      message: string;
      employee: {
        name: string;
      };
    }
  | {
      status: "error";
      message: string;
      employee?: never;
    };

export type ClockActionState =
  | {
      status: "idle" | "error";
      message: string;
      employee?: never;
      event?: never;
      time?: never;
    }
  | {
      status: "success";
      message: string;
      employee: {
        name: string;
      };
      event: ClockEvent;
      time: string;
    };

export type ClockEvent = "clock-in" | "clock-out";

export async function findEmployeeByCode(
  code: string
): Promise<ClockLookupState> {
  if (!/^\d{3}$/.test(code)) {
    return {
      status: "error",
      message: "Enter a 3-digit employee code.",
    };
  }

  const employee = await prisma.user.findFirst({
    where: {
      employeeCode: code,
      role: "EMPLOYEE",
    },
    select: {
      name: true,
    },
  });

  if (!employee) {
    return {
      status: "error",
      message: "No employee matched that code.",
    };
  }

  return {
    status: "success",
    message: "Employee found.",
    employee,
  };
}

export async function recordClockEvent(
  code: string,
  event: ClockEvent
): Promise<ClockActionState> {
  if (!/^\d{3}$/.test(code)) {
    return {
      status: "error",
      message: "Enter a 3-digit employee code.",
    };
  }

  if (event !== "clock-in" && event !== "clock-out") {
    return {
      status: "error",
      message: "Choose clock in or clock out.",
    };
  }

  const employee = await prisma.user.findFirst({
    where: {
      employeeCode: code,
      role: "EMPLOYEE",
    },
    select: {
      id: true,
      name: true,
    },
  });

  if (!employee) {
    return {
      status: "error",
      message: "No employee matched that code.",
    };
  }

  const now = new Date();
  const { startDate, endDate } = getDayRangeForInstantInAppTimeZone(now);

  if (event === "clock-in") {
    const todayEntry = await prisma.timeEntry.findFirst({
      where: {
        userId: employee.id,
        clockIn: {
          gte: startDate,
          lt: endDate,
        },
      },
      orderBy: {
        clockIn: "desc",
      },
      select: {
        id: true,
        clockOut: true,
      },
    });

    if (todayEntry) {
      return {
        status: "error",
        message: `${employee.name} has already clocked in today.`,
      };
    }

    await prisma.timeEntry.create({
      data: {
        userId: employee.id,
        clockIn: now,
      },
    });

    revalidateClockViews();

    return {
      status: "success",
      message: `${employee.name} clocked in at ${formatClockTimeInAppTimeZone(now)}.`,
      employee: {
        name: employee.name,
      },
      event,
      time: formatClockTimeInAppTimeZone(now),
    };
  }

  const openEntry = await prisma.timeEntry.findFirst({
    where: {
      userId: employee.id,
      clockIn: {
        gte: startDate,
        lt: endDate,
      },
      clockOut: null,
    },
    orderBy: {
      clockIn: "desc",
    },
    select: {
      id: true,
    },
  });

  if (!openEntry) {
    const todayEntry = await prisma.timeEntry.findFirst({
      where: {
        userId: employee.id,
        clockIn: {
          gte: startDate,
          lt: endDate,
        },
      },
      select: {
        clockOut: true,
      },
    });

    if (todayEntry?.clockOut) {
      return {
        status: "error",
        message: `${employee.name} has already clocked out today.`,
      };
    }

    return {
      status: "error",
      message: `${employee.name} has not clocked in today.`,
    };
  }

  await prisma.timeEntry.update({
    where: {
      id: openEntry.id,
    },
    data: {
      clockOut: now,
    },
  });

  revalidateClockViews();

  return {
    status: "success",
    message: `${employee.name} clocked out at ${formatClockTimeInAppTimeZone(now)}.`,
    employee: {
      name: employee.name,
    },
    event,
    time: formatClockTimeInAppTimeZone(now),
  };
}

function revalidateClockViews() {
  revalidatePath("/");
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-employee");
}
