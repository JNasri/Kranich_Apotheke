"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Timer } from "lucide-react";

type ClockSummary = {
  employeeKey: string;
  name: string;
  username: string;
  entryCount: number;
  totalMinutes: number;
  hasOpenEntry: boolean;
};

type AdminClockCalendarProps = {
  summaries: ClockSummary[];
  selectedFrom: string;
  selectedTo: string;
};

export function AdminClockCalendar({
  summaries,
  selectedFrom,
  selectedTo,
}: AdminClockCalendarProps) {
  const locale = useLocale();
  const de = locale === "de";
  const t = useTranslations("AdminClockCalendar");
  const titleId = useId();
  const numberFormatter = new Intl.NumberFormat(locale);
  const totalMinutes = summaries.reduce(
    (sum, summary) => sum + summary.totalMinutes,
    0,
  );

  return (
    <section className="panel" aria-labelledby={titleId}>
      <div className="panel-header">
        <div>
          <h2 id={titleId}>{de ? "Arbeitszeiten" : "Working time"}</h2>
          <p className="muted mt-1 text-sm">
            {selectedFrom === selectedTo
              ? t("singleDay", {
                  date: formatDisplayDate(selectedFrom, locale),
                })
              : t("range", {
                  from: formatDisplayDate(selectedFrom, locale),
                  to: formatDisplayDate(selectedTo, locale),
                })}
          </p>
        </div>
      </div>
      <div className="panel-body stack">
        <DateRangeFilter
          key={`${selectedFrom}:${selectedTo}`}
          selectedFrom={selectedFrom}
          selectedTo={selectedTo}
        />
        <dl className="row flex-wrap gap-6">
          <div>
            <dt className="muted text-sm">
              {de ? "Teammitglieder" : "Team members"}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {numberFormatter.format(summaries.length)}
            </dd>
          </div>
          <div>
            <dt className="muted text-sm">
              {de ? "Erfasste Arbeitszeit" : "Recorded working time"}
            </dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">
              {formatDuration(totalMinutes)}{" "}
              <span className="text-sm font-normal">h</span>
            </dd>
          </div>
        </dl>
      </div>
      {summaries.length > 0 ? (
        <div className="table-wrap">
          <table className="data-table min-w-[520px]">
            <caption className="sr-only">{t("workedTimeTitle")}</caption>
            <thead>
              <tr>
                <th scope="col">{de ? "Teammitglied" : "Team member"}</th>
                <th scope="col">{t("entries")}</th>
                <th scope="col">{t("hours")}</th>
                <th scope="col">{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((summary) => (
                <tr key={summary.employeeKey}>
                  <td>
                    <strong>{summary.name}</strong>
                    <small className="muted block">@{summary.username}</small>
                  </td>
                  <td className="tabular-nums">
                    {numberFormatter.format(summary.entryCount)}
                  </td>
                  <td className="tabular-nums">
                    {formatDuration(summary.totalMinutes)}
                  </td>
                  <td>
                    <span
                      className={
                        summary.hasOpenEntry ? "badge badge-warning" : "badge"
                      }
                    >
                      {summary.hasOpenEntry
                        ? de
                          ? "Arbeitszeit läuft"
                          : "Session in progress"
                        : t("complete")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <Timer size={28} strokeWidth={1.4} aria-hidden="true" />
          <h3>{de ? "Noch keine Arbeitszeiten" : "No working time yet"}</h3>
          <p>
            {de
              ? "Für diesen Zeitraum liegen keine Zeiteinträge vor. Wählen Sie einen anderen Zeitraum."
              : "There are no time entries for this period. Choose another date range."}
          </p>
        </div>
      )}
    </section>
  );
}

function DateRangeFilter({
  selectedFrom,
  selectedTo,
}: Pick<AdminClockCalendarProps, "selectedFrom" | "selectedTo">) {
  const de = useLocale() === "de";
  const router = useRouter();
  const errorId = useId();
  const [invalidRange, setInvalidRange] = useState(false);
  const [pending, startTransition] = useTransition();

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const from = String(values.get("from") ?? "");
    const to = String(values.get("to") ?? "");
    if (!parseDateInputValue(from) || !parseDateInputValue(to) || from > to) {
      setInvalidRange(true);
      return;
    }
    setInvalidRange(false);
    const params = new URLSearchParams(window.location.search);
    params.set("from", from);
    params.set("to", to);
    startTransition(() =>
      router.replace(`/dashboard-admin?${params.toString()}`, {
        scroll: false,
      }),
    );
  }

  return (
    <form onSubmit={applyRange} aria-busy={pending} className="stack">
      <div className="form-grid">
        <label className="field">
          <span>{de ? "Von" : "From"}</span>
          <input
            className="input"
            type="date"
            name="from"
            defaultValue={selectedFrom}
            required
            disabled={pending}
            aria-invalid={invalidRange}
            aria-describedby={invalidRange ? errorId : undefined}
            onChange={() => setInvalidRange(false)}
          />
        </label>
        <label className="field">
          <span>{de ? "Bis" : "To"}</span>
          <input
            className="input"
            type="date"
            name="to"
            defaultValue={selectedTo}
            required
            disabled={pending}
            aria-invalid={invalidRange}
            aria-describedby={invalidRange ? errorId : undefined}
            onChange={() => setInvalidRange(false)}
          />
        </label>
      </div>
      {invalidRange ? (
        <p id={errorId} role="alert" className="field-help">
          {de
            ? "Wählen Sie einen gültigen Zeitraum. Das Enddatum darf nicht vor dem Startdatum liegen."
            : "Choose a valid date range. The end date must not precede the start date."}
        </p>
      ) : null}
      <div className="form-actions">
        <button
          type="submit"
          disabled={pending}
          className="button button-secondary"
        >
          {pending ? (
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          ) : null}
          {pending
            ? de
              ? "Wird geladen …"
              : "Loading …"
            : de
              ? "Zeitraum anwenden"
              : "Apply date range"}
        </button>
        <span role="status" className="sr-only">
          {pending
            ? de
              ? "Arbeitszeiten werden geladen."
              : "Loading working time."
            : ""}
        </span>
      </div>
    </form>
  );
}

function parseDateInputValue(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
}

function formatDisplayDate(value: string, locale: string) {
  const date = parseDateInputValue(value);
  return date
    ? new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date)
    : "—";
}

function formatDuration(value: number) {
  if (!Number.isFinite(value)) return "—";
  const totalMinutes = Math.max(0, Math.floor(value));
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, "0")}`;
}
