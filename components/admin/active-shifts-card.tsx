"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Clock3, X } from "lucide-react";
import { APP_TIME_ZONE } from "@/lib/app-time";

type ActiveShiftRecord = {
  id: string;
  name: string;
  username: string;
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
  const de = locale === "de";
  const t = useTranslations("ActiveShiftsCard");
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const timeFormatter = new Intl.DateTimeFormat(locale, {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  function openDialog() {
    setOpenedAt(Date.now());
    dialogRef.current?.showModal();
    closeRef.current?.focus();
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-haspopup="dialog"
        className="panel cursor-pointer text-left text-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      >
        <span className="panel-body block">
          <span className="row justify-between">
            <span className="muted text-base">{t("todaysShifts")}</span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </span>
          <span className="mt-4 block text-4xl font-semibold tracking-tight tabular-nums">
            {new Intl.NumberFormat(locale).format(value)}
          </span>
        </span>
      </button>

      <dialog
        ref={dialogRef}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-4xl overflow-y-auto rounded-lg border border-border bg-white p-0 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2 id={titleId}>{t("todaysShiftRecords")}</h2>
              <p id={descriptionId} className="muted mt-1 text-sm">
                {de
                  ? "Laufende Arbeitszeiten werden beim Öffnen aktualisiert."
                  : "Ongoing durations are updated when this overview opens."}
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={t("closeTodaysShifts")}
              className="button button-ghost shrink-0"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {activeShiftRecords.length > 0 ? (
            <div className="table-wrap">
              <table className="data-table min-w-[640px]">
                <caption className="sr-only">{t("todaysShiftRecords")}</caption>
                <thead>
                  <tr>
                    <th scope="col">{de ? "Teammitglied" : "Team member"}</th>
                    <th scope="col">{de ? "Kommen" : "Clock in"}</th>
                    <th scope="col">{de ? "Gehen" : "Clock out"}</th>
                    <th scope="col">{t("totalTime")}</th>
                    <th scope="col">{t("status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeShiftRecords.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <strong>{record.name}</strong>
                        <small className="muted block">
                          @{record.username}
                        </small>
                      </td>
                      <td className="tabular-nums">
                        {formatClockTime(record.clockIn, timeFormatter)}
                      </td>
                      <td className="tabular-nums">
                        {record.clockOut ? (
                          formatClockTime(record.clockOut, timeFormatter)
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td className="tabular-nums">
                        {formatTotalTime(
                          record.clockIn,
                          record.clockOut,
                          openedAt,
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            record.clockOut ? "badge" : "badge badge-success"
                          }
                        >
                          {record.clockOut
                            ? t("completed")
                            : de
                              ? "Im Dienst"
                              : "On duty"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Clock3 size={28} strokeWidth={1.4} aria-hidden="true" />
              <h3>{t("noShifts")}</h3>
              <p>{t("recordsAppearHere")}</p>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

function formatClockTime(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : formatter.format(date);
}

function formatTotalTime(
  clockIn: string,
  clockOut: string | null,
  openedAt: number | null,
) {
  const start = new Date(clockIn).getTime();
  const end = clockOut ? new Date(clockOut).getTime() : openedAt;
  if (end === null || !Number.isFinite(start) || !Number.isFinite(end))
    return "—";
  const totalMinutes = Math.max(0, Math.floor((end - start) / 60_000));
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, "0")}`;
}
