import Link from "next/link";
import { SignInDestinationReady } from "@/components/auth/sign-in-transition";
import { getLocale } from "next-intl/server";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  MessageSquarePlus,
} from "lucide-react";
import { requireUser } from "@/lib/access";
import {
  APP_TIME_ZONE,
  addDaysToDateInputValue,
  formatClockTimeInAppTimeZone,
  formatDateInputValueInAppTimeZone,
  getDateRangeInAppTimeZone,
} from "@/lib/app-time";
import { prisma } from "@/lib/prisma";

export default async function EmployeeDashboard() {
  const user = await requireUser();
  const locale = await getLocale();
  const de = locale === "de";
  const now = new Date();
  const today = formatDateInputValueInAppTimeZone(now);
  const day = new Date(`${today}T12:00:00Z`).getUTCDay();
  const weekStart = addDaysToDateInputValue(today, -((day + 6) % 7));
  const monthStart = `${today.slice(0, 7)}-01`;
  const weekRange = getDateRangeInAppTimeZone(weekStart, today)!;
  const monthRange = getDateRangeInAppTimeZone(monthStart, today)!;
  const earliest =
    weekRange.startDate < monthRange.startDate
      ? weekRange.startDate
      : monthRange.startDate;
  const scope = {
    pharmacyId: user.pharmacyId,
    userId: user.id,
    voidedAt: null,
  };
  const [openShift, recent, periodEntries, pendingRequests] = await Promise.all(
    [
      prisma.timeEntry.findFirst({
        where: { ...scope, clockIn: { not: null }, clockOut: null },
        orderBy: { clockIn: "desc" },
        select: { clockIn: true },
      }),
      prisma.timeEntry.findMany({
        where: scope,
        orderBy: { clockIn: "desc" },
        take: 8,
        select: { id: true, clockIn: true, clockOut: true, createdAt: true },
      }),
      prisma.timeEntry.findMany({
        where: {
          ...scope,
          clockIn: { not: null, lt: now },
          OR: [{ clockOut: { gte: earliest } }, { clockOut: null }],
        },
        select: { clockIn: true, clockOut: true },
      }),
      prisma.employeeRequest.count({
        where: {
          pharmacyId: user.pharmacyId,
          userId: user.id,
          status: "PENDING",
        },
      }),
    ],
  );
  const minutes = (start: Date) =>
    periodEntries.reduce(
      (sum, entry) =>
        sum +
        (entry.clockIn
          ? Math.max(
              0,
              Math.min((entry.clockOut ?? now).getTime(), now.getTime()) -
                Math.max(entry.clockIn.getTime(), start.getTime()),
            ) / 60000
          : 0),
      0,
    );
  const weekMinutes = minutes(weekRange.startDate);
  const progress =
    user.weeklyTargetMinutes > 0
      ? Math.min(100, (weekMinutes / user.weeklyTargetMinutes) * 100)
      : 0;
  const number = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
      value / 60,
    );
  const date = (value: Date) =>
    value.toLocaleDateString(locale, {
      timeZone: APP_TIME_ZONE,
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
  return (
    <main className="page-shell employee-page">
      <SignInDestinationReady pathname="/dashboard-employee" />
      <div className="page-heading">
        <div>
          <p className="muted">
            {now.toLocaleDateString(locale, {
              timeZone: APP_TIME_ZONE,
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1>{de ? "Meine Arbeitszeit" : "My working time"}</h1>
        </div>
        {user.role === "ADMIN" ? (
          <Link href="/dashboard-admin" className="button button-secondary">
            {de ? "Zur Teamverwaltung" : "Team workspace"}
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <section className="employee-overview">
        <div className="shift-card">
          <div className="row justify-between">
            <strong>{de ? "Aktuelle Schicht" : "Current shift"}</strong>
            <Clock3 size={23} strokeWidth={1.4} aria-hidden="true" />
          </div>
          <span className="shift-status">
            <span
              className={
                openShift
                  ? "status-dot status-dot-light"
                  : "status-dot status-dot-off"
              }
            />
            {openShift
              ? de
                ? "Im Dienst"
                : "On duty"
              : de
                ? "Ausgestempelt"
                : "Clocked out"}
          </span>
          {openShift?.clockIn ? (
            <p>
              {`${de ? "Eingestempelt am" : "Clocked in on"} ${date(openShift.clockIn)}, ${formatClockTimeInAppTimeZone(openShift.clockIn)}`}
            </p>
          ) : null}
          {user.canClock ? (
            <Link className="button shift-button" href="/terminal">
              {de ? "Zum Zeitterminal" : "Open time terminal"}
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          ) : (
            <p className="shift-notice">
              {de
                ? "Die Zeiterfassung ist für Ihr Konto nicht freigegeben."
                : "Time tracking is disabled for your account."}
            </p>
          )}
        </div>
        <div className="panel week-card">
          <div className="row justify-between">
            <strong>{de ? "Diese Woche" : "This week"}</strong>
            <CalendarDays size={20} strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="week-value">
            {number(weekMinutes)} <span>h</span>
          </div>
          <div
            className="week-progress"
            role="progressbar"
            aria-label={de ? "Wochenziel" : "Weekly target"}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <p>
            {de ? "Wochenziel" : "Weekly target"}
            <strong>{number(user.weeklyTargetMinutes)} h</strong>
          </p>
          <p className="muted">
            {de
              ? "Montag bis heute · laufende Schichten vorläufig"
              : "Monday to today · running shifts provisional"}
          </p>
          <div className="month-total">
            <span>{de ? "Dieser Monat" : "This month"}</span>
            <strong>{number(minutes(monthRange.startDate))} h</strong>
          </div>
        </div>
      </section>
      <Link href="/dashboard-employee/requests" className="request-callout">
        <span className="request-icon">
          <MessageSquarePlus size={22} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <span>
          <strong>{de ? "Anfrage einreichen" : "Submit a request"}</strong>
        </span>
        {pendingRequests > 0 ? (
          <span className="badge badge-warning">
            {pendingRequests} {de ? "offen" : "pending"}
          </span>
        ) : null}
        <ArrowUpRight size={19} aria-hidden="true" />
      </Link>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>{de ? "Letzte Zeiteinträge" : "Recent time entries"}</h2>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{de ? "Datum" : "Date"}</th>
                <th>{de ? "Kommen" : "Clock in"}</th>
                <th>{de ? "Gehen" : "Clock out"}</th>
                <th>{de ? "Dauer" : "Duration"}</th>
                <th>{de ? "Status" : "Status"}</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <strong>{date(entry.clockIn ?? entry.createdAt)}</strong>
                  </td>
                  <td className="tabular-nums">
                    {entry.clockIn
                      ? formatClockTimeInAppTimeZone(entry.clockIn)
                      : "—"}
                  </td>
                  <td className="tabular-nums">
                    {entry.clockOut ? (
                      <>
                        {formatClockTimeInAppTimeZone(entry.clockOut)}
                        {entry.clockIn &&
                        formatDateInputValueInAppTimeZone(entry.clockOut) !==
                          formatDateInputValueInAppTimeZone(entry.clockIn) ? (
                          <small>{date(entry.clockOut)}</small>
                        ) : null}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="tabular-nums">
                    {entry.clockIn && entry.clockOut
                      ? `${number(Math.max(0, entry.clockOut.getTime() - entry.clockIn.getTime()) / 60000)} h`
                      : "—"}
                  </td>
                  <td>
                    <span
                      className={
                        entry.clockOut ? "badge" : "badge badge-success"
                      }
                    >
                      {entry.clockOut ? (
                        <>
                          <Check size={12} aria-hidden="true" />
                          {de ? "Erfasst" : "Recorded"}
                        </>
                      ) : (
                        <>
                          <span className="status-dot" />
                          {de ? "Läuft" : "Running"}
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!recent.length ? (
            <div className="empty-state">
              <Clock3 size={30} strokeWidth={1.3} aria-hidden="true" />
              <h3>{de ? "Noch keine Zeiteinträge" : "No time entries yet"}</h3>
              <p>
                {de
                  ? "Nach der ersten Schicht erscheinen hier Ihre Zeiteinträge."
                  : "Your time entries will appear after your first shift."}
              </p>
            </div>
          ) : null}
        </div>
        <div className="panel-bottom">
          <Link className="text-link" href="/dashboard-employee/requests">
            {de ? "Korrektur anfragen" : "Request a correction"}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
