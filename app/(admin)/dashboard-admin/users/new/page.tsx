import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowLeft, ShieldCheck, UserPlus } from "lucide-react";
import { CreateUserForm } from "@/components/forms/create-user-form";

export default async function NewUserPage() {
  const t = await getTranslations("NewUserPage");

  return (
    <main className="flex-1 text-zinc-950">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <section>
          <Link
            href="/dashboard-admin"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("back")}
          </Link>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                {t("eyebrow")}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                {t("title")}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600">
                {t("subtitle")}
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
              {t("accountDetails")}
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              {t("accountDetailsSubtitle")}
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
              {t("roleGuide")}
            </h2>
            <div className="mt-4 space-y-4 text-sm text-zinc-600">
              <p>{t("employeeGuide")}</p>
              <p>{t("adminGuide")}</p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
