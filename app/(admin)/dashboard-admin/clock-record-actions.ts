"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import {
  formatDateInputValueInAppTimeZone,
  formatTimeInputValueInAppTimeZone,
  getDateRangeInAppTimeZone,
  isDateInputValue,
  parseDateAndTimeInAppTimeZone,
} from "@/lib/app-time";
import { prisma } from "@/lib/prisma";

export type EditableClockRecord = {
  id: string | null;
  date: string;
  clockInTime: string;
  clockOutTime: string;
};

export type ClockRecordActionResult =
  | {
      status: "success";
      message: string;
      records: EditableClockRecord[];
    }
  | {
      status: "error";
      message: string;
      records?: never;
    };

type DateRangeInput = {
  employeeId: string;
  from: string;
  to: string;
};

type SaveClockRecordsInput = DateRangeInput & {
  records: EditableClockRecord[];
};

type DeleteClockRecordInput = DateRangeInput & {
  recordId: string;
};

export async function getEmployeeClockRecords({
  employeeId,
  from,
  to,
}: DateRangeInput): Promise<ClockRecordActionResult> {
  const access = await assertAdminAccess();

  if (!access.ok) return access;

  const employee = await getEmployee(employeeId);

  if (!employee) {
    return {
      status: "error",
      message: "Choose a valid employee.",
    };
  }

  const range = getDateFilterRange(from, to);

  if (!range) {
    return {
      status: "error",
      message: "Choose a valid date or period.",
    };
  }

  const records = await prisma.timeEntry.findMany({
    where: {
      userId: employeeId,
      clockIn: {
        gte: range.startDate,
        lt: range.endDate,
      },
    },
    orderBy: { clockIn: "asc" },
    select: {
      id: true,
      clockIn: true,
      clockOut: true,
    },
  });

  return {
    status: "success",
    message:
      records.length > 0
        ? "Clock records loaded."
        : "No clock records found for this selection.",
    records: records.map((record) => ({
      id: record.id,
      date: formatDateInputValueInAppTimeZone(record.clockIn),
      clockInTime: formatTimeInputValueInAppTimeZone(record.clockIn),
      clockOutTime: formatTimeInputValueInAppTimeZone(record.clockOut),
    })),
  };
}

export async function saveEmployeeClockRecords({
  employeeId,
  from,
  to,
  records,
}: SaveClockRecordsInput): Promise<ClockRecordActionResult> {
  const access = await assertAdminAccess();

  if (!access.ok) return access;

  const employee = await getEmployee(employeeId);

  if (!employee) {
    return {
      status: "error",
      message: "Choose a valid employee.",
    };
  }

  const range = getDateFilterRange(from, to);

  if (!range) {
    return {
      status: "error",
      message: "Choose a valid date or period.",
    };
  }

  if (records.length === 0) {
    return {
      status: "error",
      message: "Add or edit at least one clock record before saving.",
    };
  }

  for (const record of records) {
    if (!isDateInputValue(record.date)) {
      return {
        status: "error",
        message: "Every row needs a valid date.",
      };
    }

    if (!record.clockInTime) {
      return {
        status: "error",
        message: "Every row needs a clock-in time.",
      };
    }

    const clockIn = parseDateAndTimeInAppTimeZone(
      record.date,
      record.clockInTime
    );
    const clockOut = record.clockOutTime
      ? parseDateAndTimeInAppTimeZone(record.date, record.clockOutTime)
      : null;

    if (!clockIn || (record.clockOutTime && !clockOut)) {
      return {
        status: "error",
        message: "Use valid clock-in and clock-out times.",
      };
    }

    if (clockOut && clockOut <= clockIn) {
      return {
        status: "error",
        message: "Clock-out time must be after clock-in time.",
      };
    }

    if (clockIn < range.startDate || clockIn >= range.endDate) {
      return {
        status: "error",
        message: "Clock-in times must stay inside the selected date period.",
      };
    }
  }

  await prisma.$transaction([
    ...records.map((record) => {
      const clockIn = parseDateAndTimeInAppTimeZone(
        record.date,
        record.clockInTime
      );
      const clockOut = record.clockOutTime
        ? parseDateAndTimeInAppTimeZone(record.date, record.clockOutTime)
        : null;

      if (!clockIn) {
        throw new Error("Invalid clock-in time.");
      }

      if (record.id) {
        return prisma.timeEntry.updateMany({
          where: {
            id: record.id,
            userId: employeeId,
          },
          data: {
            clockIn,
            clockOut,
          },
        });
      }

      return prisma.timeEntry.create({
        data: {
          userId: employeeId,
          clockIn,
          clockOut,
        },
        select: { id: true },
      });
    }),
  ]);

  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-employee");

  return getEmployeeClockRecords({ employeeId, from, to });
}

export async function deleteEmployeeClockRecord({
  employeeId,
  recordId,
  from,
  to,
}: DeleteClockRecordInput): Promise<ClockRecordActionResult> {
  const access = await assertAdminAccess();

  if (!access.ok) return access;

  const employee = await getEmployee(employeeId);

  if (!employee || !recordId) {
    return {
      status: "error",
      message: "Choose a valid clock record.",
    };
  }

  const range = getDateFilterRange(from, to);

  if (!range) {
    return {
      status: "error",
      message: "Choose a valid date or period.",
    };
  }

  const result = await prisma.timeEntry.deleteMany({
    where: {
      id: recordId,
      userId: employeeId,
      clockIn: {
        gte: range.startDate,
        lt: range.endDate,
      },
    },
  });

  if (result.count === 0) {
    return {
      status: "error",
      message: "That clock record could not be found.",
    };
  }

  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-employee");

  return getEmployeeClockRecords({ employeeId, from, to });
}

async function assertAdminAccess() {
  const session = await auth();

  if (!session?.user || (session.user as { role?: string }).role !== "ADMIN") {
    return {
      ok: false as const,
      status: "error" as const,
      message: "Only admins can edit clock records.",
    };
  }

  return { ok: true as const };
}

async function getEmployee(employeeId: string) {
  if (!employeeId) return null;

  return prisma.user.findFirst({
    where: {
      id: employeeId,
      role: "EMPLOYEE",
    },
    select: { id: true },
  });
}

function getDateFilterRange(fromValue: string, toValue: string) {
  return getDateRangeInAppTimeZone(fromValue, toValue);
}
