import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  History,
  TimerReset,
} from "lucide-react";
import Link from "next/link";
import {
  APP_TIME_ZONE,
  formatClockTimeInAppTimeZone,
} from "@/lib/app-time";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function EmployeeDashboard() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  const [openShift, recentEntries] = userId
    ? await Promise.all([
        prisma.timeEntry.findFirst({
          where: { userId, clockIn: { not: null }, clockOut: null },
          orderBy: { createdAt: "desc" },
        }),
        prisma.timeEntry.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
      ])
    : [null, []];

  const displayName = session?.user?.name ?? "there";
  const initials = displayName
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const openShiftStartTime = openShift?.clockIn
    ? formatTime(openShift.clockIn)
    : null;

  return (
    <main className="flex-1 text-zinc-950">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section>
          <h2 className="text-3xl font-semibold tracking-tight">
            Employee dashboard
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Review your shift status and recent time activity.
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex size-14 items-center justify-center rounded-lg bg-emerald-700 text-lg font-semibold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-tight">
                  Hello, {displayName}
                </h2>
                <p className="text-sm text-zinc-600">Employee account</p>
              </div>
            </div>

            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                {openShift ? (
                  <Clock3 className="size-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {openShift ? "Currently clocked in" : "Ready for your shift"}
              </div>
              <p className="mt-2 text-sm text-emerald-800">
                {openShiftStartTime
                  ? `Started at ${openShiftStartTime}`
                  : "No open time entry is active right now."}
              </p>
            </div>

            <div className="mt-5 grid gap-2">
              <Link
                href="/"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 active:translate-y-px"
              >
                <Clock3 className="size-4" aria-hidden="true" />
                Open clock
              </Link>
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50">
                <TimerReset className="size-4" aria-hidden="true" />
                Request correction
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Recent time entries
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Your latest clock activity will appear here.
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <History className="size-5" aria-hidden="true" />
              </div>
            </div>

            <div className="mt-5 divide-y divide-zinc-100">
              {recentEntries.length > 0 ? (
                recentEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="grid gap-3 py-4 sm:grid-cols-[1fr_auto]"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex size-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                        <CalendarDays className="size-4" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-zinc-950">
                          {(entry.clockIn ?? entry.createdAt).toLocaleDateString(
                            "en-US",
                            {
                              timeZone: APP_TIME_ZONE,
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            }
                          )}
                        </p>
                        <p className="mt-1 text-sm text-zinc-500">
                          {entry.clockIn ? formatTime(entry.clockIn) : "No clock in"}{" "}
                          -{" "}
                          {entry.clockOut
                            ? formatTime(entry.clockOut)
                            : "In progress"}
                        </p>
                      </div>
                    </div>
                    <span className="self-center rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700">
                      {entry.clockOut ? "Complete" : "Open"}
                    </span>
                  </div>
                ))
              ) : (
                <div className="py-12 text-center">
                  <p className="text-sm font-semibold text-zinc-950">
                    No time entries yet
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    Your clock activity will show up after your first shift.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function formatTime(date: Date) {
  return formatClockTimeInAppTimeZone(date);
}
