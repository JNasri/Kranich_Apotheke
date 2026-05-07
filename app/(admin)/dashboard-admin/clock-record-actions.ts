"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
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
  deletedRecordIds: string[];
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
      date: formatDateInputValue(record.clockIn),
      clockInTime: formatTimeInputValue(record.clockIn),
      clockOutTime: formatTimeInputValue(record.clockOut),
    })),
  };
}

export async function saveEmployeeClockRecords({
  employeeId,
  from,
  to,
  records,
  deletedRecordIds,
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

  if (records.length === 0 && deletedRecordIds.length === 0) {
    return {
      status: "error",
      message: "Add, edit, or remove at least one clock record before saving.",
    };
  }

  const sanitizedDeletedRecordIds = [
    ...new Set(deletedRecordIds.filter(Boolean)),
  ];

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

    const clockIn = parseDateAndTimeInputValue(record.date, record.clockInTime);
    const clockOut = record.clockOutTime
      ? parseDateAndTimeInputValue(record.date, record.clockOutTime)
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
    ...(sanitizedDeletedRecordIds.length > 0
      ? [
          prisma.timeEntry.deleteMany({
            where: {
              userId: employeeId,
              id: { in: sanitizedDeletedRecordIds },
            },
          }),
        ]
      : []),
    ...records.map((record) => {
      const clockIn = parseDateAndTimeInputValue(
        record.date,
        record.clockInTime
      );
      const clockOut = record.clockOutTime
        ? parseDateAndTimeInputValue(record.date, record.clockOutTime)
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
  if (!isDateInputValue(fromValue) || !isDateInputValue(toValue)) return null;

  const fromDate = parseDateInputValue(fromValue);
  const toDate = parseDateInputValue(toValue);
  const startDate = fromDate <= toDate ? fromDate : toDate;
  const rangeEndDate = fromDate <= toDate ? toDate : fromDate;
  const endDate = new Date(rangeEndDate);

  endDate.setDate(endDate.getDate() + 1);

  return { startDate, endDate };
}

function isDateInputValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function parseDateInputValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function parseDateAndTimeInputValue(dateValue: string, timeValue: string) {
  if (!isDateInputValue(dateValue) || !/^\d{2}:\d{2}$/.test(timeValue)) {
    return null;
  }

  const [year, month, day] = dateValue.split("-").map(Number);
  const [hours, minutes] = timeValue.split(":").map(Number);
  const date = new Date(year, month - 1, day, hours, minutes);

  if (Number.isNaN(date.getTime())) return null;

  return date;
}

function formatDateInputValue(date: Date | null) {
  if (!date) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatTimeInputValue(date: Date | null) {
  if (!date) return "";

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}
