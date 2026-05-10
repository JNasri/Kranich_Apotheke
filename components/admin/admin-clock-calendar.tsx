"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, Clock3, Timer } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import { de, enUS } from "date-fns/locale";

type ClockSummary = {
  employeeKey: string;
  name: string;
  username: string;
  employeeCode: string | null;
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
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("AdminClockCalendar");
  const selectedRange = useMemo<DateRange>(
    () => ({
      from: parseDateInputValue(selectedFrom),
      to: parseDateInputValue(selectedTo),
    }),
    [selectedFrom, selectedTo]
  );
  const isSingleDay = selectedFrom === selectedTo;
  const totalMinutes = summaries.reduce(
    (sum, summary) => sum + summary.totalMinutes,
    0
  );

  function handleSelect(range: DateRange | undefined) {
    if (!range?.from) return;

    const from = formatDateInputValue(range.from);
    const to = formatDateInputValue(range.to ?? range.from);

    router.replace(`/dashboard-admin?from=${from}&to=${to}`, {
      scroll: false,
    });
  }

  return (
    <section className="rounded-lg border border-zinc-200 bg-white shadow-sm lg:col-span-2">
      <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            {isSingleDay
              ? t("singleDay", { date: formatDisplayDate(selectedFrom, locale) })
              : t("range", {
                  from: formatDisplayDate(selectedFrom, locale),
                  to: formatDisplayDate(selectedTo, locale),
                })}
          </p>
        </div>
        <div className="grid gap-2 text-sm text-zinc-600 sm:grid-cols-2 lg:min-w-80">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
              {t("employees")}
            </span>
            <span className="mt-1 block text-xl font-semibold text-zinc-950">
              {summaries.length}
            </span>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700">
              {t("totalWorked")}
            </span>
            <span className="mt-1 block text-xl font-semibold text-emerald-950">
              {formatDuration(totalMinutes)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-5 border-t border-zinc-100 p-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(520px,1.05fr)]">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
          <DayPicker
            mode="range"
            selected={selectedRange}
            onSelect={handleSelect}
            fixedWeeks
            locale={locale === "de" ? de : enUS}
            className="admin-clock-calendar relative"
            classNames={{
              months: "grid gap-5",
              month: "rounded-lg bg-white p-3 shadow-sm ring-1 ring-zinc-200",
              month_caption:
                "mb-3 flex h-9 items-center justify-center text-sm font-semibold text-zinc-950",
              caption_label: "rounded-lg px-2 py-1",
              nav: "absolute right-8 top-8 flex items-center gap-2",
              button_previous:
                "inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50",
              button_next:
                "inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50",
              chevron: "size-4 fill-zinc-700",
              month_grid: "w-full table-fixed border-separate border-spacing-1",
              weekdays: "text-xs font-semibold uppercase text-zinc-400",
              weekday: "h-8 text-center",
              week: "",
              day: "p-0 text-center align-middle",
              day_button:
                "mx-auto flex size-10 items-center justify-center rounded-lg text-sm font-semibold text-zinc-700 transition hover:bg-emerald-50 hover:text-emerald-900 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/20",
              outside: "opacity-30",
              today:
                "rounded-lg ring-2 ring-amber-300 [&>button]:text-amber-900",
              selected:
                "[&>button]:bg-emerald-700 [&>button]:text-white [&>button]:hover:bg-emerald-800",
              range_middle:
                "rounded-lg bg-emerald-50 [&>button]:bg-emerald-50 [&>button]:text-emerald-900",
              range_start: "rounded-lg bg-emerald-700",
              range_end: "rounded-lg bg-emerald-700",
            }}
          />
        </div>

        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-5 py-4">
            <div>
              <h3 className="text-base font-semibold tracking-tight">
                {t("workedTimeTitle")}
              </h3>
              <p className="mt-1 text-sm text-zinc-500">
                {t("workedTimeSubtitle")}
              </p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CalendarClock className="size-5" aria-hidden="true" />
            </div>
          </div>

          {summaries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead className="bg-zinc-50 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">{t("employee")}</th>
                    <th className="px-5 py-3">{t("entries")}</th>
                    <th className="px-5 py-3">{t("hours")}</th>
                    <th className="px-5 py-3">{t("status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {summaries.map((summary) => (
                    <tr
                      key={summary.employeeKey}
                      className="transition hover:bg-emerald-50/50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-bold text-white">
                            {getInitials(summary.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-zinc-950">
                              {summary.name}
                            </p>
                            <p className="truncate text-xs text-zinc-500">
                              @{summary.username}
                              {summary.employeeCode
                                ? ` - ${t("code")} ${summary.employeeCode}`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-medium text-zinc-700">
                        {summary.entryCount}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                          <Clock3 className="size-3.5" aria-hidden="true" />
                          {formatDuration(summary.totalMinutes)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={
                            summary.hasOpenEntry
                              ? "inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                              : "inline-flex items-center rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700"
                          }
                        >
                          {summary.hasOpenEntry ? t("active") : t("complete")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
                <Timer className="size-6" aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm font-semibold text-zinc-950">
                {t("noData")}
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                {t("noDataSubtitle")}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function parseDateInputValue(value: string) {
  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function formatDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parseDateInputValue(value));
}

function formatDuration(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}:${String(minutes).padStart(2, "0")}`;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
