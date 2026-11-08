"use server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent, withAudit } from "@/lib/audit";
import { lockEmployee, validateIntervals } from "@/lib/attendance";
import {
  formatDateInputValueInAppTimeZone,
  formatTimeInputValueInAppTimeZone,
  getDateRangeInAppTimeZone,
  parseDateAndTimeInAppTimeZone,
} from "@/lib/app-time";

export type EditableClockRecord = {
  id: string | null;
  date: string;
  clockInTime: string;
  clockOutTime: string;
  clockOutDate?: string;
  version?: string;
};
export type ClockRecordActionResult =
  | { status: "success"; message: string; records: EditableClockRecord[] }
  | { status: "error"; message: string; records?: never };
type DateRangeInput = { employeeId: string; from: string; to: string };
type SaveInput = DateRangeInput & {
  records: EditableClockRecord[];
  reason?: string;
};
type DeleteInput = DateRangeInput & {
  recordId: string;
  reason?: string;
  version?: string;
};
const failure = (message: string): ClockRecordActionResult => ({
  status: "error",
  message,
});

export async function getEmployeeClockRecords(
  input: DateRangeInput,
): Promise<ClockRecordActionResult> {
  const manager = await requireManager();
  const range = getDateRangeInAppTimeZone(input.from, input.to);
  if (
    !range ||
    range.endDate.getTime() - range.startDate.getTime() > 367 * 86400000
  )
    return failure(
      "Zeitraum ungültig (max. 1 Jahr). / Invalid range (max. 1 year).",
    );
  const employee = await prisma.user.findFirst({
    where: { id: input.employeeId, pharmacyId: manager.pharmacyId },
  });
  if (!employee)
    return failure("Mitarbeiter nicht gefunden. / Employee not found.");
  const records = await prisma.timeEntry.findMany({
    where: {
      pharmacyId: manager.pharmacyId,
      userId: employee.id,
      clockIn: { gte: range.startDate, lt: range.endDate },
      voidedAt: null,
    },
    orderBy: { clockIn: "asc" },
    take: 500,
  });
  await auditEvent(actorContext(manager), {
    action: "ATTENDANCE_VIEWED",
    entityType: "User",
    entityId: employee.id,
    summary: "Zeitnachweise eingesehen / Attendance records viewed",
    metadata: { from: input.from, to: input.to },
  });
  return {
    status: "success",
    message: "",
    records: records.map((record) => ({
      id: record.id,
      date: formatDateInputValueInAppTimeZone(record.clockIn),
      clockInTime: formatTimeInputValueInAppTimeZone(record.clockIn),
      clockOutTime: formatTimeInputValueInAppTimeZone(record.clockOut),
      clockOutDate: record.clockOut
        ? formatDateInputValueInAppTimeZone(record.clockOut)
        : "",
      version: record.updatedAt.toISOString(),
    })),
  };
}
export async function saveEmployeeClockRecords(
  input: SaveInput,
): Promise<ClockRecordActionResult> {
  const manager = await requireManager();
  const range = getDateRangeInAppTimeZone(input.from, input.to);
  const reason = input.reason?.trim() || "";
  if (reason.length < 5 || reason.length > 500)
    return failure(
      "Begründung mit 5–500 Zeichen erforderlich. / A reason of 5–500 characters is required.",
    );
  if (
    !range ||
    !Array.isArray(input.records) ||
    input.records.length < 1 ||
    input.records.length > 100
  )
    return failure(
      "Gültigen Zeitraum und 1–100 Einträge wählen. / Choose a valid range and 1–100 records.",
    );
  const parsed = input.records.map((record) => ({
    id: record.id,
    version: record.version,
    clockIn: parseDateAndTimeInAppTimeZone(record.date, record.clockInTime),
    clockOut: record.clockOutTime
      ? parseDateAndTimeInAppTimeZone(
          record.clockOutDate || record.date,
          record.clockOutTime,
        )
      : null,
    hasOut: Boolean(record.clockOutTime),
  }));
  if (
    parsed.some(
      (row) =>
        !row.clockIn ||
        (row.hasOut && !row.clockOut) ||
        row.clockIn! < range.startDate ||
        row.clockIn! >= range.endDate,
    )
  )
    return failure(
      "Datum/Zeit ungültig. Nachtarbeit: Ausstempeldatum wählen. / Invalid date/time; select an end date for overnight work. Ambiguous/nonexistent DST times require clarification.",
    );
  const intervals = parsed.map((row) => ({ ...row, clockIn: row.clockIn! }));
  if (!validateIntervals(intervals))
    return failure(
      "Zeiten überlappen oder Ende liegt vor Beginn. / Sessions overlap or end precedes start.",
    );
  const ids = parsed.flatMap((row) => (row.id ? [row.id] : []));
  if (new Set(ids).size !== ids.length)
    return failure("Doppelte Einträge / Duplicate records");
  try {
    await withAudit(
      actorContext(manager, "ATTENDANCE_CORRECTED", reason),
      async (tx) => {
        await lockEmployee(tx, input.employeeId);
        const user = await tx.user.findFirst({
          where: { id: input.employeeId, pharmacyId: manager.pharmacyId },
        });
        if (!user)
          throw new Error("Mitarbeiter nicht gefunden / Employee not found");
        const originals = await tx.timeEntry.findMany({
          where: {
            id: { in: ids },
            userId: user.id,
            pharmacyId: manager.pharmacyId,
            voidedAt: null,
            clockIn: { gte: range.startDate, lt: range.endDate },
          },
        });
        if (originals.length !== ids.length)
          throw new Error(
            "Eintrag nicht gefunden. Neu laden. / Record missing. Reload.",
          );
        for (const row of intervals) {
          if (row.id) {
            const original = originals.find((item) => item.id === row.id)!;
            if (
              !row.version ||
              original.updatedAt.toISOString() !== row.version
            )
              throw new Error(
                "Zwischenzeitlich geändert. Neu laden. / Changed by another user. Reload.",
              );
          }
        }
        // Temporarily void edited records inside this transaction, allowing safe swaps of interval boundaries.
        // Every intermediate row state is also audited; rollback removes all effects if validation fails.
        if (ids.length > 1)
          await tx.timeEntry.updateMany({
            where: { id: { in: ids }, pharmacyId: manager.pharmacyId },
            data: { voidedAt: new Date() },
          });
        for (const row of intervals) {
          if (row.id)
            await tx.timeEntry.update({
              where: { id: row.id },
              data: {
                clockIn: row.clockIn,
                clockOut: row.clockOut,
                voidedAt: null,
                source: "MANAGER_CORRECTION",
              },
            });
          else
            await tx.timeEntry.create({
              data: {
                userId: user.id,
                pharmacyId: manager.pharmacyId,
                clockIn: row.clockIn,
                clockOut: row.clockOut,
                source: "MANAGER_CORRECTION",
              },
            });
        }
      },
    );
  } catch (error) {
    const text =
      error instanceof Error && !error.message.includes("prisma")
        ? error.message
        : "Änderung abgelehnt. Überschneidungen prüfen und neu laden. / Change rejected. Check overlaps and reload.";
    return failure(text.slice(0, 240));
  }
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  revalidatePath("/dashboard-employee");
  revalidatePath("/terminal");
  return getEmployeeClockRecords(input);
}
export async function deleteEmployeeClockRecord(
  input: DeleteInput,
): Promise<ClockRecordActionResult> {
  const manager = await requireManager();
  const reason = input.reason?.trim() || "";
  const range = getDateRangeInAppTimeZone(input.from, input.to);
  if (reason.length < 5 || reason.length > 500 || !range)
    return failure(
      "Gültiger Zeitraum und Begründung (5–500 Zeichen) erforderlich. / Valid range and reason required.",
    );
  try {
    await withAudit(
      actorContext(manager, "ATTENDANCE_VOIDED", reason),
      async (tx) => {
        await lockEmployee(tx, input.employeeId);
        const record = await tx.timeEntry.findFirst({
          where: {
            id: input.recordId,
            userId: input.employeeId,
            pharmacyId: manager.pharmacyId,
            voidedAt: null,
            clockIn: { gte: range.startDate, lt: range.endDate },
          },
        });
        if (!record)
          throw new Error("Eintrag nicht gefunden / Record not found");
        if (input.version && input.version !== record.updatedAt.toISOString())
          throw new Error(
            "Eintrag geändert. Neu laden. / Record changed. Reload.",
          );
        await tx.timeEntry.update({
          where: { id: record.id },
          data: { voidedAt: new Date() },
        });
      },
    );
  } catch {
    return failure(
      "Eintrag konnte nicht storniert werden. Bitte neu laden. / Could not void record. Reload.",
    );
  }
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  revalidatePath("/dashboard-employee");
  revalidatePath("/terminal");
  return getEmployeeClockRecords(input);
}
