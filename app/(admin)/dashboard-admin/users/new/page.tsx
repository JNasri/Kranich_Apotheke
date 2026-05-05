import Link from "next/link";
import { ArrowLeft, ShieldCheck, UserPlus } from "lucide-react";
import { CreateUserForm } from "@/components/forms/create-user-form";

export default function NewUserPage() {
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
                Add a user
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600">
                Create an employee or admin account with a secure initial
                password. Employee clock codes are assigned here by an admin,
                never by the employee.
              </p>
            </div>
            <div className="flex size-12 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <UserPlus className="size-6" aria-hidden="true" />
            </div>
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[1fr_0.72fr]">
          <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold tracking-tight">
              Account details
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Usernames must be unique. Passwords are hashed before storage.
            </p>
            <div className="mt-6">
              <CreateUserForm />
            </div>
          </section>

          <aside className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex size-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">
              Role guide
            </h2>
            <div className="mt-4 space-y-4 text-sm text-zinc-600">
              <p>
                Employees should be used for daily shift tracking and personal
                time-entry access.
              </p>
              <p>
                Admins can create more accounts and view system-level staffing
                information, so keep that role limited to trusted operators.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
