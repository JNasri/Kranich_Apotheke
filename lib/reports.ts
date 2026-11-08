import {
  addDaysToDateInputValue,
  formatDateInputValueInAppTimeZone,
  getDateRangeInAppTimeZone,
} from "./app-time";

export const MAX_REPORT_DAYS = 366;
export const MAX_REPORT_RECORDS = 100_000;
export const MAX_REPORT_EMPLOYEES = 1_000;
export type ReportPeriod = "day" | "week" | "month" | "range";
export type ReportGrouping = "day" | "week" | "month";
export type ReportStatus = "all" | "complete" | "open";
export type ReportFilters = {
  period: ReportPeriod;
  group: ReportGrouping;
  status: ReportStatus;
  from: string;
  to: string;
  userId: string;
  startDate: Date;
  endDate: Date;
};
export type ReportEmployee = {
  id: string;
  name: string;
  username: string;
  weeklyTargetMinutes: number;
};
export type ReportInterval = {
  id: string;
  userId: string;
  clockIn: Date | null;
  clockOut: Date | null;
  voidedAt?: Date | null;
};
export type ReportRow = {
  userId: string;
  name: string;
  username: string;
  from: string;
  to: string;
  milliseconds: number;
  openEntries: number;
  entries: number;
};
export type ReportResult = {
  rows: ReportRow[];
  employees: Array<
    ReportEmployee & { milliseconds: number; openEntries: number }
  >;
  milliseconds: number;
  openEntries: number;
  invalidEntries: number;
};

export class ReportInputError extends Error {
  constructor(
    public readonly code: "dates" | "range" | "filter" | "limit" | "employee",
  ) {
    super(code);
  }
}

export function isCalendarDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function calendarDays(from: string, to: string): number {
  return (
    (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) /
      86_400_000 +
    1
  );
}

export function parseReportFilters(
  values: Record<string, string | undefined>,
  now = new Date(),
): ReportFilters {
  const period = values.period ?? "week";
  const group = values.group ?? "day";
  const status = values.status ?? "all";
  if (
    !["day", "week", "month", "range"].includes(period) ||
    !["day", "week", "month"].includes(group) ||
    !["all", "complete", "open"].includes(status)
  ) {
    throw new ReportInputError("filter");
  }
  const today = formatDateInputValueInAppTimeZone(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  const weekStart = addDaysToDateInputValue(today, -((weekday + 6) % 7));
  const monthStart = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(`${monthStart}T12:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const monthEnd = addDaysToDateInputValue(
    nextMonth.toISOString().slice(0, 10),
    -1,
  );
  const from =
    period === "range"
      ? (values.from ?? "")
      : period === "day"
        ? today
        : period === "month"
          ? monthStart
          : weekStart;
  const to =
    period === "range"
      ? (values.to ?? "")
      : period === "day"
        ? today
        : period === "month"
          ? monthEnd
          : addDaysToDateInputValue(weekStart, 6);
  if (!isCalendarDate(from) || !isCalendarDate(to) || from > to)
    throw new ReportInputError("dates");
  if (calendarDays(from, to) > MAX_REPORT_DAYS)
    throw new ReportInputError("range");
  const range = getDateRangeInAppTimeZone(from, to);
  if (!range) throw new ReportInputError("dates");
  const userId = values.userId ?? "";
  if (userId.length > 128 || (userId && !/^[a-zA-Z0-9_-]+$/.test(userId)))
    throw new ReportInputError("employee");
  return {
    period: period as ReportPeriod,
    group: group as ReportGrouping,
    status: status as ReportStatus,
    userId,
    from,
    to,
    startDate: range.startDate,
    endDate: range.endDate,
  };
}

/** Shared by page and CSV. Half-open overlap boundaries avoid counting midnight twice. */
export function reportEntryWhere(
  pharmacyId: string,
  filters: ReportFilters,
  now: Date,
) {
  const end = new Date(Math.min(filters.endDate.getTime(), now.getTime()));
  return {
    pharmacyId,
    voidedAt: null,
    ...(filters.userId ? { userId: filters.userId } : {}),
    user: { pharmacyId },
    clockIn: { not: null, lt: end },
    ...(filters.status === "open"
      ? { clockOut: null }
      : filters.status === "complete"
        ? { clockOut: { not: null, gt: filters.startDate } }
        : {
            OR: [{ clockOut: null }, { clockOut: { gt: filters.startDate } }],
          }),
  };
}

function bucketForDay(day: string, group: ReportGrouping): string {
  if (group === "month") return `${day.slice(0, 7)}-01`;
  if (group === "week")
    return addDaysToDateInputValue(
      day,
      -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7),
    );
  return day;
}

/** Open intervals are provisional through `now`; gaps and absences never become worked time. */
export function buildReport(
  employees: ReportEmployee[],
  intervals: ReportInterval[],
  filters: ReportFilters,
  now: Date,
): ReportResult {
  const people = new Map(employees.map((employee) => [employee.id, employee]));
  const totals = new Map(
    employees.map((employee) => [
      employee.id,
      { ...employee, milliseconds: 0, openEntries: 0 },
    ]),
  );
  const rows = new Map<
    string,
    ReportRow & { entryIds: Set<string>; openIds: Set<string> }
  >();
  const days: Array<{ day: string; start: number; end: number }> = [];
  for (
    let day = filters.from;
    day <= filters.to;
    day = addDaysToDateInputValue(day, 1)
  ) {
    const range = getDateRangeInAppTimeZone(day, day);
    if (!range) throw new ReportInputError("dates");
    days.push({
      day,
      start: range.startDate.getTime(),
      end: range.endDate.getTime(),
    });
  }
  let milliseconds = 0;
  let openEntries = 0;
  let invalidEntries = 0;
  for (const entry of intervals) {
    if (
      entry.voidedAt ||
      !people.has(entry.userId) ||
      (filters.userId && filters.userId !== entry.userId)
    )
      continue;
    if (
      (filters.status === "open" && entry.clockOut !== null) ||
      (filters.status === "complete" && entry.clockOut === null)
    )
      continue;
    const start = entry.clockIn?.getTime();
    const recordedEnd = entry.clockOut?.getTime();
    if (
      start === undefined ||
      !Number.isFinite(start) ||
      (recordedEnd !== undefined &&
        (!Number.isFinite(recordedEnd) || recordedEnd <= start))
    ) {
      invalidEntries++;
      continue;
    }
    const end = Math.min(
      recordedEnd ?? now.getTime(),
      now.getTime(),
      filters.endDate.getTime(),
    );
    const clippedStart = Math.max(start, filters.startDate.getTime());
    if (end <= clippedStart) continue;
    const total = totals.get(entry.userId)!;
    total.milliseconds += end - clippedStart;
    milliseconds += end - clippedStart;
    if (!entry.clockOut) {
      total.openEntries++;
      openEntries++;
    }
    for (const day of days) {
      const duration =
        Math.min(end, day.end) - Math.max(clippedStart, day.start);
      if (duration <= 0) continue;
      const bucket = bucketForDay(day.day, filters.group);
      const key = `${entry.userId}:${bucket}`;
      let row = rows.get(key);
      if (!row) {
        const employee = people.get(entry.userId)!;
        row = {
          userId: employee.id,
          name: employee.name,
          username: employee.username,
          from: day.day,
          to: day.day,
          milliseconds: 0,
          entries: 0,
          openEntries: 0,
          entryIds: new Set(),
          openIds: new Set(),
        };
        rows.set(key, row);
      }
      row.from = row.from < day.day ? row.from : day.day;
      row.to = row.to > day.day ? row.to : day.day;
      row.milliseconds += duration;
      row.entryIds.add(entry.id);
      if (!entry.clockOut) row.openIds.add(entry.id);
    }
  }
  return {
    rows: [...rows.values()]
      .map(({ entryIds, openIds, ...row }) => ({
        ...row,
        entries: entryIds.size,
        openEntries: openIds.size,
      }))
      .sort(
        (a, b) =>
          a.from.localeCompare(b.from) ||
          a.name.localeCompare(b.name) ||
          a.userId.localeCompare(b.userId),
      ),
    employees: [...totals.values()],
    milliseconds,
    openEntries,
    invalidEntries,
  };
}

export function decimalHours(milliseconds: number): string {
  return (milliseconds / 3_600_000).toFixed(2);
}

/** RFC 4180 plus spreadsheet formula protection, including leading whitespace/control bytes. */
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+\-@]/u.test(text) || /^[\t\r\n]/.test(text))
    text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function reportCsv(
  result: ReportResult,
  filters: ReportFilters,
  locale: string,
  now: Date,
): string {
  const de = locale === "de";
  const header = de
    ? [
        "Zeilentyp",
        "Mitarbeiter-ID",
        "Name",
        "Benutzername",
        "Von",
        "Bis",
        "Erfasste Nettoarbeitszeit (Stunden)",
        "Exakte Millisekunden",
        "Offene Buchungen",
        "Berechnet am (UTC)",
      ]
    : [
        "Row type",
        "Employee ID",
        "Name",
        "Username",
        "From",
        "To",
        "Recorded net working hours",
        "Exact milliseconds",
        "Open entries",
        "Calculated at (UTC)",
      ];
  const calculated = now.toISOString();
  const rows: unknown[][] = [header];
  for (const row of result.rows)
    rows.push([
      de ? "Zeitraum" : "Period",
      row.userId,
      row.name,
      row.username,
      row.from,
      row.to,
      decimalHours(row.milliseconds),
      row.milliseconds,
      row.openEntries,
      calculated,
    ]);
  for (const employee of result.employees)
    rows.push([
      de ? "Person gesamt" : "Employee total",
      employee.id,
      employee.name,
      employee.username,
      filters.from,
      filters.to,
      decimalHours(employee.milliseconds),
      employee.milliseconds,
      employee.openEntries,
      calculated,
    ]);
  rows.push([
    de ? "Gesamt" : "Grand total",
    "",
    "",
    "",
    filters.from,
    filters.to,
    decimalHours(result.milliseconds),
    result.milliseconds,
    result.openEntries,
    calculated,
  ]);
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export function reportQuery(filters: ReportFilters): string {
  return new URLSearchParams({
    period: filters.period,
    group: filters.group,
    status: filters.status,
    from: filters.from,
    to: filters.to,
    userId: filters.userId,
  }).toString();
}
