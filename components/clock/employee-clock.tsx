"use client";

import { useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, Delete, Loader2, LogIn, LogOut } from "lucide-react";
import {
  findEmployeeByCode,
  recordClockEvent,
  type ClockActionState,
  type ClockLookupState,
} from "@/app/clock-actions";

const keypad = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "clear",
  "0",
  "back",
];

const initialLookup: ClockLookupState = {
  status: "idle",
  message: "",
};

const initialClockAction: ClockActionState = {
  status: "idle",
  message: "",
};

export function EmployeeClock() {
  const t = useTranslations("EmployeeClock");
  const [code, setCode] = useState("");
  const [selectedCode, setSelectedCode] = useState("");
  const [lookup, setLookup] = useState<ClockLookupState>(initialLookup);
  const [clockAction, setClockAction] =
    useState<ClockActionState>(initialClockAction);
  const [confirmation, setConfirmation] =
    useState<Extract<ClockActionState, { status: "success" }> | null>(null);
  const [isLookupPending, startLookup] = useTransition();
  const [isClockPending, startClockAction] = useTransition();

  const isModalOpen = lookup.status === "success";
  const isOverlayOpen = isLookupPending || isModalOpen || confirmation;
  const maskedCode = code.padEnd(3, " ");

  useEffect(() => {
    if (!isModalOpen || isClockPending || confirmation) {
      return;
    }

    const timeout = window.setTimeout(() => {
      clearCode();
    }, 20000);

    return () => window.clearTimeout(timeout);
  }, [isModalOpen, isClockPending, confirmation]);

  useEffect(() => {
    if (!confirmation) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setConfirmation(null);
      clearCode();
    }, 4000);

    return () => window.clearTimeout(timeout);
  }, [confirmation]);

  function addDigit(digit: string) {
    if (code.length >= 3 || isOverlayOpen || isClockPending) {
      return;
    }

    const nextCode = `${code}${digit}`;
    setCode(nextCode);
    setLookup(initialLookup);
    setClockAction(initialClockAction);
    setSelectedCode("");

    if (nextCode.length === 3) {
      startLookup(async () => {
        const result = await findEmployeeByCode(nextCode);
        setLookup(result);
        setSelectedCode(result.status === "success" ? nextCode : "");
        setCode("");
      });
    }
  }

  function clearCode() {
    setCode("");
    setSelectedCode("");
    setLookup(initialLookup);
    setClockAction(initialClockAction);
    setConfirmation(null);
  }

  function removeLastDigit() {
    if (isLookupPending || isClockPending) {
      return;
    }

    setCode((currentCode) => currentCode.slice(0, -1));
    setLookup(initialLookup);
    setClockAction(initialClockAction);
  }

  function submitClockEvent(event: "clock-in" | "clock-out") {
    startClockAction(async () => {
      const result = await recordClockEvent(selectedCode, event);
      setClockAction(result);

      if (result.status === "success") {
        setConfirmation(result);
      }
    });
  }

  return (
    <main className="flex flex-1 text-zinc-950">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 sm:px-6 lg:px-8">
        <section className="grid flex-1 items-center gap-5 py-4 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="max-w-md">
            <p className="text-sm font-semibold uppercase text-zinc-500">
              {t("enterCode")}
            </p>
            <div
              aria-label={t("employeeCode")}
              className="mt-4 grid h-16 grid-cols-3 gap-2 sm:h-[4.5rem] sm:gap-3"
            >
              {maskedCode.split("").map((digit, index) => (
                <div
                  key={index}
                  className="flex items-center justify-center rounded-lg border border-zinc-300 bg-white text-4xl font-bold shadow-sm"
                >
                  {digit.trim() ? "*" : ""}
                </div>
              ))}
            </div>

            <div aria-live="polite" className="mt-4 min-h-10">
              {isLookupPending ? (
                <p className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("checkingCode")}
                </p>
              ) : lookup.status === "error" ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                  {lookup.message}
                </p>
              ) : clockAction.message ? (
                <p
                  className={
                    clockAction.status === "success"
                      ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800"
                      : "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
                  }
                >
                  {clockAction.message}
                </p>
              ) : (
                <p className="text-sm text-zinc-500">
                  {t("startHint")}
                </p>
              )}
            </div>
          </div>

          <div className="grid w-full max-w-sm grid-cols-3 gap-2 justify-self-center sm:max-w-md sm:gap-3 lg:justify-self-end">
            {keypad.map((key) => {
              if (key === "clear") {
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={clearCode}
                    className="flex aspect-square items-center justify-center rounded-lg border border-zinc-300 bg-white text-xs font-bold uppercase text-zinc-600 shadow-sm transition hover:border-emerald-700 hover:bg-emerald-50 active:scale-[0.98] active:border-emerald-700 active:bg-emerald-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 sm:text-sm"
                  >
                    {t("clear")}
                  </button>
                );
              }

              if (key === "back") {
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={removeLastDigit}
                    aria-label={t("deleteLastDigit")}
                    className="flex aspect-square items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 shadow-sm transition hover:border-emerald-700 hover:bg-emerald-50 active:scale-[0.98] active:border-emerald-700 active:bg-emerald-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25"
                  >
                    <Delete className="size-6" aria-hidden="true" />
                  </button>
                );
              }

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => addDigit(key)}
                  className="flex aspect-square items-center justify-center rounded-lg border border-zinc-300 bg-white text-3xl font-bold shadow-sm transition hover:border-emerald-700 hover:bg-emerald-50 active:scale-[0.98] active:border-emerald-700 active:bg-emerald-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 sm:text-4xl"
                >
                  {key}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {isLookupPending ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("checkingEmployeeCode")}
          className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/35 px-4 backdrop-blur-sm"
        >
          <div className="grid min-h-56 w-full max-w-lg place-items-center rounded-lg border border-white/70 bg-white/95 p-8 text-center shadow-2xl">
            <Loader2 className="size-12 animate-spin text-emerald-700" aria-hidden="true" />
            <div>
              <p className="mt-5 text-3xl font-semibold text-zinc-950">
                {t("checkingTitle")}
              </p>
              <p className="mt-2 text-sm font-medium text-zinc-500">
                {t("oneMoment")}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {isModalOpen && !confirmation ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clock-dialog-title"
          className="fixed inset-0 z-50 grid place-items-center bg-zinc-950/35 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl rounded-lg border border-zinc-200 bg-white p-5 shadow-2xl transition-all duration-300 animate-in fade-in zoom-in-95 sm:p-6">
            <button
              type="button"
              onClick={clearCode}
              className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 transition hover:text-zinc-950"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t("back")}
            </button>

            <div className="mt-5 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <Check className="size-6" aria-hidden="true" />
              </div>
              <h2
                id="clock-dialog-title"
                className="mt-4 text-3xl font-semibold"
              >
                {t("helloName", { name: lookup.employee.name })}
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                {t("chooseAction")}
              </p>
            </div>

            {clockAction.message ? (
              <p
                aria-live="polite"
                className={
                  clockAction.status === "success"
                    ? "mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-sm font-semibold text-emerald-800"
                    : "mt-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700"
                }
              >
                {clockAction.message}
              </p>
            ) : null}

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={isClockPending}
                onClick={() => submitClockEvent("clock-in")}
                className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg bg-emerald-700 p-5 text-xl font-bold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 disabled:pointer-events-none disabled:opacity-60"
              >
                {isClockPending ? (
                  <Loader2 className="size-8 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="size-8" aria-hidden="true" />
                )}
                {t("clockIn")}
              </button>
              <button
                type="button"
                disabled={isClockPending}
                onClick={() => submitClockEvent("clock-out")}
                className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-lg bg-zinc-950 p-5 text-xl font-bold text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-900/25 disabled:pointer-events-none disabled:opacity-60"
              >
                {isClockPending ? (
                  <Loader2 className="size-8 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="size-8" aria-hidden="true" />
                )}
                {t("clockOut")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmation ? (
        <div
          role="status"
          aria-live="assertive"
          className="fixed inset-0 z-[60] grid place-items-center bg-emerald-950/65 px-4 backdrop-blur-md"
        >
          <div className="w-full max-w-3xl rounded-lg border border-white/20 bg-white p-8 text-center shadow-2xl transition-all duration-500 animate-in fade-in zoom-in-95 sm:p-12">
            <div className="mx-auto flex size-20 items-center justify-center rounded-lg bg-emerald-700 text-white shadow-lg sm:size-24">
              {confirmation.event === "clock-in" ? (
                <LogIn className="size-10 sm:size-12" aria-hidden="true" />
              ) : (
                <LogOut className="size-10 sm:size-12" aria-hidden="true" />
              )}
            </div>

            <p className="mt-8 text-sm font-bold uppercase tracking-wide text-emerald-700">
              {confirmation.event === "clock-in"
                ? t("clockInSaved")
                : t("clockOutSaved")}
            </p>
            <h2 className="mt-3 text-5xl font-bold text-zinc-950 sm:text-7xl">
              {confirmation.event === "clock-in" ? t("hello") : t("goodbye")}
              <br />
              {confirmation.employee.name}
            </h2>
            <p className="mt-6 text-2xl font-semibold text-zinc-700 sm:text-3xl">
              {confirmation.event === "clock-in"
                ? t("clockedInAt")
                : t("clockedOutAt")}{" "}
              <span className="text-emerald-700">{confirmation.time}</span>
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
