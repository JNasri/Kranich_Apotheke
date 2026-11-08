import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";
import {
  buildReport,
  parseReportFilters,
  reportQuery,
  ReportInputError,
} from "@/lib/reports";
import { loadReport, reportEmployeeOptions } from "./data";
import { PrintReport } from "@/components/reports/print-report";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const manager = await requireManager();
  const [locale, params, people] = await Promise.all([
    getLocale(),
    searchParams,
    reportEmployeeOptions(),
  ]);
  const de = locale === "de",
    now = new Date();
  const values = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  let filters = parseReportFilters({}, now),
    error = "";
  let report = buildReport([], [], filters, now);
  try {
    filters = parseReportFilters(values, now);
    report = await loadReport(filters, now);
  } catch (e) {
    if (!(e instanceof ReportInputError)) throw e;
    error = de
      ? "Ungültige Auswahl oder zu viele Daten. Wählen Sie einen gültigen Zeitraum mit höchstens 366 Tagen und bei Bedarf eine einzelne Person."
      : "Invalid selection or too many records. Choose at most 366 days and, if needed, one employee.";
  }
  await auditEvent(actorContext(manager), {
    action: "REPORT_VIEWED",
    entityType: "TimeEntry",
    summary: "Arbeitszeitauswertung eingesehen / Working time report viewed",
    metadata: { from: filters.from, to: filters.to, group: filters.group },
  });
  const hours = (milliseconds: number) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(milliseconds / 3600000);
  const date = (value: string) =>
    new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  return (
    <main className="page-shell reports-page">
      <header className="page-heading">
        <div>
          <h1>{de ? "Auswertungen" : "Reports"}</h1>
        </div>
        {!error ? (
          <div className="row no-print flex-wrap">
            <Link
              className="button button-secondary"
              href={`/api/reports/csv?${reportQuery(filters)}`}
            >
              {de ? "CSV herunterladen" : "Download CSV"}
            </Link>
            <PrintReport query={reportQuery(filters)} de={de} />
          </div>
        ) : null}
      </header>
      <form className="panel no-print grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
        <label className="field">
          {de ? "Zeitraum" : "Period"}
          <select className="input" name="period" defaultValue={filters.period}>
            <option value="day">{de ? "Heute" : "Today"}</option>
            <option value="week">{de ? "Diese Woche" : "This week"}</option>
            <option value="month">{de ? "Dieser Monat" : "This month"}</option>
            <option value="range">
              {de ? "Eigener Zeitraum" : "Custom range"}
            </option>
          </select>
        </label>
        <label className="field">
          {de ? "Gruppierung" : "Grouping"}
          <select className="input" name="group" defaultValue={filters.group}>
            <option value="day">{de ? "Täglich" : "Daily"}</option>
            <option value="week">{de ? "Wöchentlich" : "Weekly"}</option>
            <option value="month">{de ? "Monatlich" : "Monthly"}</option>
          </select>
        </label>
        <label className="field">
          {de ? "Teammitglied" : "Employee"}
          <select className="input" name="userId" defaultValue={filters.userId}>
            <option value="">{de ? "Gesamtes Team" : "Whole team"}</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
                {person.active ? "" : de ? " (inaktiv)" : " (inactive)"}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {de ? "Buchungsstatus" : "Entry status"}
          <select className="input" name="status" defaultValue={filters.status}>
            <option value="all">{de ? "Alle Buchungen" : "All entries"}</option>
            <option value="complete">
              {de ? "Nur abgeschlossen" : "Completed only"}
            </option>
            <option value="open">
              {de ? "Nur offen (vorläufig)" : "Open only (provisional)"}
            </option>
          </select>
        </label>
        <label className="field">
          {de ? "Von (bei eigenem Zeitraum)" : "From (custom range)"}
          <input
            className="input"
            type="date"
            name="from"
            defaultValue={filters.from}
          />
        </label>
        <label className="field">
          {de ? "Bis (bei eigenem Zeitraum)" : "To (custom range)"}
          <input
            className="input"
            type="date"
            name="to"
            defaultValue={filters.to}
          />
        </label>
        <div className="self-end sm:col-span-2">
          <button className="button">
            {de ? "Auswertung erstellen" : "Generate report"}
          </button>
        </div>
      </form>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <section className="metrics-grid">
            <div className="metric-card metric-featured">
              <span className="metric-label">
                {de ? "Erfasste Arbeitszeit" : "Recorded working time"}
              </span>
              <p className="metric-value">
                {hours(report.milliseconds)} <small>h</small>
              </p>
              <span className="metric-detail">
                {date(filters.from)} – {date(filters.to)}
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">
                {de ? "Teammitglieder" : "Employees"}
              </span>
              <p className="metric-value">{report.employees.length}</p>
              <span className="metric-detail">
                {de
                  ? "Inklusive inaktiver Konten"
                  : "Includes inactive accounts"}
              </span>
            </div>
            <div className="metric-card">
              <span className="metric-label">
                {de ? "Offene Buchungen" : "Open entries"}
              </span>
              <p className="metric-value">{report.openEntries}</p>
              <span className="metric-detail">
                {de
                  ? "Bis zum Berechnungszeitpunkt vorläufig"
                  : "Provisional up to calculation time"}
              </span>
            </div>
          </section>
          <div className="panel p-5 text-sm text-stone-600">
            <p className="mb-2">
              <strong>{de ? "Berechnung" : "Calculation"}</strong>
            </p>
            <p className="mb-0">
              {de
                ? "Erfasste Arbeitsintervalle ohne Buchungslücken. Keine pauschalen Pausenabzüge oder Abwesenheitsgutschriften. Offene Buchungen sind vorläufig; Zeitumstellungen und Mitternachtsgrenzen werden berücksichtigt."
                : "Recorded work intervals, excluding gaps. No automatic break deductions or absence credits. Open entries are provisional; daylight saving and midnight boundaries are respected."}
            </p>
            {report.invalidEntries ? (
              <p className="mt-3 text-brand-strong">
                {de
                  ? `${report.invalidEntries} ungültige Altbuchung(en) nicht mitgerechnet. Bitte prüfen.`
                  : `${report.invalidEntries} invalid legacy entries excluded. Please review.`}
              </p>
            ) : null}
          </div>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>{de ? "Stunden je Person" : "Hours per employee"}</h2>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{de ? "Teammitglied" : "Employee"}</th>
                    <th>
                      {de
                        ? "Vertragliche Wochenstunden¹"
                        : "Contracted weekly hours¹"}
                    </th>
                    <th>{de ? "Offene Buchungen" : "Open entries"}</th>
                    <th className="text-right">
                      {de ? "Erfasste Stunden" : "Recorded hours"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.employees.map((person) => (
                    <tr key={person.id}>
                      <td>
                        <strong>{person.name}</strong>
                        <small>@{person.username}</small>
                      </td>
                      <td>{hours(person.weeklyTargetMinutes * 60000)} h</td>
                      <td>{person.openEntries || "—"}</td>
                      <td className="text-right font-semibold tabular-nums">
                        {hours(person.milliseconds)} h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="panel-note">
              {de
                ? "¹ Information aus dem Profil; keine Überstundenberechnung. Feiertage, Urlaubsgutschriften und individuelle Arbeitstage sind hier nicht verrechnet."
                : "¹ Profile information; not an overtime calculation. Public holidays, leave credits and individual working days are not reconciled here."}
            </p>
          </section>
          <section className="panel">
            <div className="panel-header">
              <h2>{de ? "Details nach Zeitraum" : "Details by period"}</h2>
              <span className="badge">
                {report.rows.length} {de ? "Zeilen" : "rows"}
              </span>
            </div>
            {report.rows.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{de ? "Zeitraum" : "Period"}</th>
                      <th>{de ? "Teammitglied" : "Employee"}</th>
                      <th>{de ? "Buchungen" : "Entries"}</th>
                      <th>{de ? "Status" : "Status"}</th>
                      <th className="text-right">{de ? "Stunden" : "Hours"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((row) => (
                      <tr key={`${row.userId}:${row.from}`}>
                        <td>
                          {date(row.from)}
                          {row.to !== row.from ? ` – ${date(row.to)}` : ""}
                        </td>
                        <td>{row.name}</td>
                        <td>{row.entries}</td>
                        <td>
                          <span
                            className={`badge ${row.openEntries ? "badge-warning" : "badge-success"}`}
                          >
                            {row.openEntries
                              ? de
                                ? "Vorläufig"
                                : "Provisional"
                              : de
                                ? "Abgeschlossen"
                                : "Complete"}
                          </span>
                        </td>
                        <td className="text-right font-semibold tabular-nums">
                          {hours(row.milliseconds)} h
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <h3>
                  {de
                    ? "Keine Arbeitszeiten für diese Auswahl"
                    : "No working time for this selection"}
                </h3>
                <p>
                  {de
                    ? "Ändern Sie den Zeitraum oder die Filter."
                    : "Change the period or filters."}
                </p>
              </div>
            )}
          </section>
          <p className="text-sm text-stone-500">
            {de ? "Berechnet am" : "Calculated at"}{" "}
            {now.toLocaleString(locale, { timeZone: "Europe/Berlin" })} ·
            Europe/Berlin
          </p>
        </>
      )}
    </main>
  );
}
