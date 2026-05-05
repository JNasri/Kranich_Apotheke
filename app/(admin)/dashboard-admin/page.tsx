import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  ClipboardList,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export default async function AdminDashboard() {
  const [employeeCount, adminCount, activeShifts, recentUsers] =
    await Promise.all([
      prisma.user.count({ where: { role: "EMPLOYEE" } }),
      prisma.user.count({ where: { role: "ADMIN" } }),
      prisma.timeEntry.count({
        where: { clockIn: { not: null }, clockOut: null },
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
    ]);

  const totalUsers = employeeCount + adminCount;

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

          <Link
            href="/dashboard-admin/users/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add user
          </Link>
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
            <MetricCard
              label="Active shifts"
              value={activeShifts}
              detail="Open clock-in records"
              icon={<Activity className="size-5" aria-hidden="true" />}
            />
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Access control
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Create employee or admin accounts with a username and initial
                  password.
                </p>
              </div>
              <Link
                href="/dashboard-admin/users/new"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 transition hover:bg-zinc-50"
                aria-label="Open add user page"
              >
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-6 grid gap-3">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-semibold text-emerald-950">
                  Recommended next step
                </p>
                <p className="mt-1 text-sm text-emerald-800">
                  Add your first admin backup account, then invite employees as
                  their shifts are scheduled.
                </p>
              </div>
              <Link
                href="/dashboard-admin/users/new"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                <Plus className="size-4" aria-hidden="true" />
                Create account
              </Link>
            </div>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Recent users
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Latest accounts added to the system.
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
                      </p>
                      <p className="truncate text-sm text-zinc-500">
                        @{user.username}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-semibold text-zinc-700">
                        {user.role === "ADMIN" ? "Admin" : "Employee"}
                      </span>
                      <span className="hidden text-xs text-zinc-500 sm:inline">
                        {user.createdAt.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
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
