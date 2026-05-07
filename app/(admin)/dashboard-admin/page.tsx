import Link from "next/link";
import {
  ClipboardList,
  Pencil,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { ActiveShiftsCard } from "@/components/admin/active-shifts-card";
import { AdminClockCalendar } from "@/components/admin/admin-clock-calendar";
import { EditClockRecordsModal } from "@/components/admin/edit-clock-records-modal";
import { DeleteUserButton } from "@/components/buttons/delete-user-button";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type AdminDashboardProps = {
  searchParams: Promise<{ from?: string | string[]; to?: string | string[] }>;
};

export default async function AdminDashboard({
  searchParams,
}: AdminDashboardProps) {
  const params = await searchParams;
  const todayValue = formatDateInputValue(new Date());
  const fromValue = getDateParam(params.from) ?? todayValue;
  const toValue = getDateParam(params.to) ?? fromValue;
  const { startDate, endDate } = getDateFilterRange(fromValue, toValue);
  const { startDate: todayStartDate, endDate: todayEndDate } =
    getDateFilterRange(todayValue, todayValue);
  const selectedFromValue = formatDateInputValue(startDate);
  const selectedToValue = formatDateInputValue(
    new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - 1)
  );

  const [
    session,
    employeeCount,
    adminCount,
    employees,
    recentUsers,
    clockRecords,
    activeShiftRecords,
  ] = await Promise.all([
    auth(),
    prisma.user.count({ where: { role: "EMPLOYEE" } }),
    prisma.user.count({ where: { role: "ADMIN" } }),
    prisma.user.findMany({
      where: { role: "EMPLOYEE" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        username: true,
        employeeCode: true,
      },
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        createdAt: true,
      },
      take: 5,
    }),
    prisma.timeEntry.findMany({
      where: {
        clockIn: {
          gte: startDate,
          lt: endDate,
        },
        user: {
          role: "EMPLOYEE",
        },
      },
      orderBy: { clockIn: "desc" },
      select: {
        id: true,
        clockIn: true,
        clockOut: true,
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            employeeCode: true,
          },
        },
      },
    }),
    prisma.timeEntry.findMany({
      where: {
        clockIn: {
          gte: todayStartDate,
          lt: todayEndDate,
        },
        user: {
          role: "EMPLOYEE",
        },
      },
      orderBy: { clockIn: "desc" },
      select: {
        id: true,
        clockIn: true,
        clockOut: true,
        user: {
          select: {
            name: true,
            username: true,
            employeeCode: true,
          },
        },
      },
    }),
  ]);

  const totalUsers = employeeCount + adminCount;
  const currentUserId = (session?.user as { id?: string } | undefined)?.id;
  const clockSummaries = getClockSummaries(clockRecords);
  const activeShiftRows = activeShiftRecords.map((record) => ({
    id: record.id,
    name: record.user.name,
    username: record.user.username,
    employeeCode: record.user.employeeCode,
    clockIn: record.clockIn?.toISOString() ?? new Date().toISOString(),
    clockOut: record.clockOut?.toISOString() ?? null,
  }));

  return (
    <main className="flex-1 text-zinc-950">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-950">
              Admin dashboard
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Keep roles, staffing, and time activity in one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <EditClockRecordsModal employees={employees} today={todayValue} />
            <Link
              href="/dashboard-admin/users/new"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add user
            </Link>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 lg:col-span-2">
            <MetricCard
              label="Total users"
              value={totalUsers}
              detail={`${employeeCount} employees, ${adminCount} admins`}
              icon={<Users className="size-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Employees"
              value={employeeCount}
              detail="Can access employee tools"
              icon={<ClipboardList className="size-5" aria-hidden="true" />}
            />
            <MetricCard
              label="Admins"
              value={adminCount}
              detail="Can manage user access"
              icon={<ShieldCheck className="size-5" aria-hidden="true" />}
            />
            <ActiveShiftsCard
              value={activeShiftRecords.length}
              activeShiftRecords={activeShiftRows}
            />
          </section>

          <AdminClockCalendar
            summaries={clockSummaries}
            selectedFrom={selectedFromValue}
            selectedTo={selectedToValue}
          />

          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Users</h2>
                <p className="mt-1 text-sm text-zinc-600">
                  List of all users in the system.
                </p>
              </div>
            </div>

            <div className="mt-5 divide-y divide-zinc-100">
              {recentUsers.length > 0 ? (
                recentUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-950">
                        {user.name}
                        <span className="ml-2 rounded-full border border-zinc-200 px-2 text-xs font-semibold text-zinc-700">
                          {user.role === "ADMIN" ? "Admin" : "Employee"}
                        </span>
                      </p>
                      <p className="truncate text-sm text-zinc-500">
                        @{user.username}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="hidden text-xs text-zinc-500 sm:inline">
                        {user.createdAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                      <Link
                        href={`/dashboard-admin/users/edit/${user.id}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 transition hover:bg-zinc-50"
                        aria-label={`Edit ${user.name}`}
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Link>
                      {user.id !== currentUserId ? (
                        <DeleteUserButton
                          userId={user.id}
                          userName={user.name}
                        />
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-8 text-sm text-zinc-500">
                  No users have been added yet.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-zinc-600">{label}</p>
        <div className="flex size-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
          {icon}
        </div>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-zinc-950">
        {value}
      </p>
      <p className="mt-1 text-sm text-zinc-500">{detail}</p>
    </div>
  );
}

function getClockSummaries(
  records: Array<{
    clockIn: Date | null;
    clockOut: Date | null;
    user: {
      id: string;
      name: string;
      username: string;
      employeeCode: string | null;
    };
  }>
) {
  const summaries = new Map<
    string,
    {
      employeeKey: string;
      name: string;
      username: string;
      employeeCode: string | null;
      entryCount: number;
      totalMinutes: number;
      hasOpenEntry: boolean;
    }
  >();
  const now = new Date();

  for (const record of records) {
    const summary = summaries.get(record.user.id) ?? {
      employeeKey: record.user.id,
      name: record.user.name,
      username: record.user.username,
      employeeCode: record.user.employeeCode,
      entryCount: 0,
      totalMinutes: 0,
      hasOpenEntry: false,
    };
    const clockOut = record.clockOut ?? now;

    summary.entryCount += 1;
    summary.hasOpenEntry ||= !record.clockOut;

    if (record.clockIn) {
      summary.totalMinutes += Math.max(
        0,
        Math.round((clockOut.getTime() - record.clockIn.getTime()) / 60000)
      );
    }

    summaries.set(record.user.id, summary);
  }

  return Array.from(summaries.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

function getDateParam(value: string | string[] | undefined) {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue || !/^\d{4}-\d{2}-\d{2}$/.test(rawValue)) return null;

  return rawValue;
}

function getDateFilterRange(fromValue: string, toValue: string) {
  const fromDate = parseDateInputValue(fromValue);
  const toDate = parseDateInputValue(toValue);
  const startDate = fromDate <= toDate ? fromDate : toDate;
  const rangeEndDate = fromDate <= toDate ? toDate : fromDate;
  const endDate = new Date(rangeEndDate);

  endDate.setDate(endDate.getDate() + 1);

  return { startDate, endDate };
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
