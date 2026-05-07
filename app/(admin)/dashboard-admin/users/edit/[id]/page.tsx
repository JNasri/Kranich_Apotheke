import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldCheck, UserCog } from "lucide-react";
import { EditUserForm } from "@/components/forms/edit-user-form";
import { prisma } from "@/lib/prisma";

export default async function EditUserPage({
  params,
}: PageProps<"/dashboard-admin/users/edit/[id]">) {
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      employeeCode: true,
      createdAt: true,
    },
  });

  if (!user) {
    notFound();
  }

  return (
    <main className="flex-1 text-zinc-950">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section>
          <Link
            href="/dashboard-admin"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to dashboard
          </Link>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                Access control
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                Edit {user.name}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600">
                Update account details, switch this user between employee and
                admin access, or reset their password.
              </p>
            </div>
            <div className="flex size-12 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <UserCog className="size-6" aria-hidden="true" />
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[1fr_0.72fr]">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold tracking-tight">
              Account details
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Current database values are loaded into the form. Passwords stay
              hidden and only change when you enter a new one.
            </p>
            <div className="mt-6">
              <EditUserForm user={user} />
            </div>
          </section>

          <aside className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex size-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">
              User snapshot
            </h2>
            <dl className="mt-4 grid gap-4 text-sm">
              <div>
                <dt className="font-medium text-zinc-500">Username</dt>
                <dd className="mt-1 font-semibold text-zinc-950">
                  @{user.username}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-zinc-500">Current role</dt>
                <dd className="mt-1 font-semibold text-zinc-950">
                  {user.role === "ADMIN" ? "Admin" : "Employee"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-zinc-500">Clock code</dt>
                <dd className="mt-1 font-semibold text-zinc-950">
                  {user.employeeCode ?? "None"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-zinc-500">Created</dt>
                <dd className="mt-1 font-semibold text-zinc-950">
                  {user.createdAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </main>
  );
}
