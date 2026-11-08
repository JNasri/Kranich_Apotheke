import { requireManager } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import {
  buildReport,
  MAX_REPORT_EMPLOYEES,
  MAX_REPORT_RECORDS,
  reportEntryWhere,
  ReportInputError,
  type ReportFilters,
} from "@/lib/reports";

/** The guard is intentionally here as well as at the page/API entry point. */
export async function loadReport(filters: ReportFilters, now: Date) {
  const manager = await requireManager();
  const [employees, entries] = await prisma.$transaction(
    [
      prisma.user.findMany({
        where: {
          pharmacyId: manager.pharmacyId,
          ...(filters.userId ? { id: filters.userId } : {}),
        },
        select: {
          id: true,
          name: true,
          username: true,
          weeklyTargetMinutes: true,
        },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: MAX_REPORT_EMPLOYEES + 1,
      }),
      prisma.timeEntry.findMany({
        where: reportEntryWhere(manager.pharmacyId, filters, now),
        select: { id: true, userId: true, clockIn: true, clockOut: true },
        orderBy: [{ clockIn: "asc" }, { id: "asc" }],
        take: MAX_REPORT_RECORDS + 1,
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  if (
    employees.length > MAX_REPORT_EMPLOYEES ||
    entries.length > MAX_REPORT_RECORDS
  )
    throw new ReportInputError("limit");
  if (filters.userId && employees.length !== 1)
    throw new ReportInputError("employee");
  return buildReport(employees, entries, filters, now);
}

export async function reportEmployeeOptions() {
  const manager = await requireManager();
  return prisma.user.findMany({
    where: { pharmacyId: manager.pharmacyId },
    select: { id: true, name: true, active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: MAX_REPORT_EMPLOYEES,
  });
}
