"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity, Clock3, X } from "lucide-react";

type ActiveShiftRecord = {
  id: string;
  name: string;
  username: string;
  employeeCode: string | null;
  clockIn: string;
  clockOut: string | null;
};

type ActiveShiftsCardProps = {
  value: number;
  activeShiftRecords: ActiveShiftRecord[];
};

export function ActiveShiftsCard({
  value,
  activeShiftRecords,
}: ActiveShiftsCardProps) {
  const locale = useLocale();
  const t = useTranslations("ActiveShiftsCard");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-zinc-200 bg-white p-5 text-left shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/20"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-zinc-600">
            {t("todaysShifts")}
          </p>
          <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Activity className="size-5" aria-hidden="true" />
          </div>
        </div>
        <p className="mt-4 text-3xl font-semibold tracking-tight text-zinc-950">
          {value}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          {t("todaysClockRecords")}
        </p>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="active-shifts-title"
          className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/45 px-4"
        >
          <div className="max-h-[86vh] w-full max-w-4xl overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-100 p-5">
              <div>
                <h2
                  id="active-shifts-title"
                  className="text-lg font-semibold tracking-tight text-zinc-950"
                >
                  {t("todaysShiftRecords")}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {t("clockActivityToday")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("closeTodaysShifts")}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-950"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {activeShiftRecords.length > 0 ? (
              <div className="max-h-[60vh] overflow-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead className="sticky top-0 bg-zinc-50 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">{t("employee")}</th>
                      <th className="px-5 py-3">{t("clockIn")}</th>
                      <th className="px-5 py-3">{t("clockOut")}</th>
                      <th className="px-5 py-3">{t("totalTime")}</th>
                      <th className="px-5 py-3">{t("status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {activeShiftRecords.map((record) => (
                      <tr key={record.id}>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-zinc-950">
                            {record.name}
                          </p>
                          <p className="text-xs text-zinc-500">
                            @{record.username}
                            {record.employeeCode
                              ? ` - ${t("code")} ${record.employeeCode}`
                              : ""}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                            <Clock3 className="size-3.5" aria-hidden="true" />
                            {formatClockTime(record.clockIn, locale)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          {record.clockOut ? (
                            <span className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-semibold text-zinc-700">
                              <Clock3
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {formatClockTime(record.clockOut, locale)}
                            </span>
                          ) : (
                            <span className="text-zinc-400">
                              {t("pending")}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 font-semibold text-zinc-700">
                          {formatTotalTime(record.clockIn, record.clockOut)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={
                              record.clockOut
                                ? "inline-flex items-center rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700"
                                : "inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                            }
                          >
                            {record.clockOut ? t("completed") : t("active")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center">
                <p className="text-sm font-semibold text-zinc-950">
                  {t("noShifts")}
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  {t("recordsAppearHere")}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function formatClockTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
}

function formatTotalTime(clockIn: string, clockOut: string | null) {
  const totalMinutes = Math.max(
    0,
    Math.round(
      ((clockOut ? new Date(clockOut).getTime() : Date.now()) -
        new Date(clockIn).getTime()) /
        60000
    )
  );
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}:${String(minutes).padStart(2, "0")}`;
}
