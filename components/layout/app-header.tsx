import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { UserRound } from "lucide-react";
import { LogoutButton } from "@/components/buttons/logout-button";
import { auth } from "@/lib/auth";
import { LanguageSwitcher } from "./language-switcher";
import { LiveClock } from "./live-clock";

export async function AppHeader() {
  const t = await getTranslations("Header");
  const session = await auth();
  const username = session?.user?.name;

  return (
    <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 border-b border-zinc-300/70 px-4 py-3 sm:px-6 lg:px-8">
      <Link href="/" className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase text-emerald-800">
          {t("eyebrow")}
        </p>
        <h1 className="mt-0.5 truncate text-xl font-semibold text-zinc-950 sm:text-2xl">
          Kranich Apotheke
        </h1>
      </Link>

      <div className="flex shrink-0 items-center gap-2">
        <LanguageSwitcher label={t("language")} />
        <LiveClock className="hidden sm:block" />
        {username ? (
          <>
            <div className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-700 shadow-sm">
              <UserRound className="size-4" aria-hidden="true" />
              <span className="max-w-20 truncate sm:max-w-36">{username}</span>
            </div>
            <LogoutButton
              label={t("logout")}
              className="border-zinc-300 px-3 sm:px-4"
            />
          </>
        ) : (
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-zinc-900/25"
          >
            {t("adminLogin")}
          </Link>
        )}
      </div>
    </header>
  );
}
