"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import {
  formatClockTimeInAppTimeZone,
  getDayRangeForInstantInAppTimeZone,
} from "@/lib/app-time";
import { consumeRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";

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
  const t = await getTranslations("ClockActions");
  const requestHeaders = await headers();
  const ip = getClientIpFromHeaders(requestHeaders);
  const rateLimit = consumeRateLimit(`employee-code:${ip}`, {
    maxRequests: 5,
    windowMs: 30 * 1000,
  });

  if (!rateLimit.allowed) {
    return {
      status: "error",
      message: t("rateLimited", {
        seconds: rateLimit.retryAfterSeconds,
      }),
    };
  }

  if (!/^\d{3}$/.test(code)) {
    return {
      status: "error",
      message: t("enterCode"),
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
      message: t("noMatch"),
    };
  }

  return {
    status: "success",
    message: t("found"),
    employee,
  };
}

export async function recordClockEvent(
  code: string,
  event: ClockEvent
): Promise<ClockActionState> {
  const t = await getTranslations("ClockActions");

  if (!/^\d{3}$/.test(code)) {
    return {
      status: "error",
      message: t("enterCode"),
    };
  }

  if (event !== "clock-in" && event !== "clock-out") {
    return {
      status: "error",
      message: t("chooseEvent"),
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
      message: t("noMatch"),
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
        message: t("alreadyClockedIn", { name: employee.name }),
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
      message: t("clockedIn", {
        name: employee.name,
        time: formatClockTimeInAppTimeZone(now),
      }),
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
        message: t("alreadyClockedOut", { name: employee.name }),
      };
    }

    return {
      status: "error",
      message: t("notClockedIn", { name: employee.name }),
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
    message: t("clockedOut", {
      name: employee.name,
      time: formatClockTimeInAppTimeZone(now),
    }),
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
