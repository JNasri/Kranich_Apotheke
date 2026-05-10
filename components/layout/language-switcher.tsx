"use client";

import { useLocale } from "next-intl";
import { useTransition } from "react";
import { locales, type AppLocale } from "@/i18n/locales";

const languageFlags: Record<AppLocale, string> = {
  de: "🇩🇪",
  en: "🇬🇧",
};

export function LanguageSwitcher({ label }: { label: string }) {
  const locale = useLocale() as AppLocale;
  const [pending, startTransition] = useTransition();

  function handleChange(nextLocale: string) {
    if (!locales.includes(nextLocale as AppLocale) || nextLocale === locale) {
      return;
    }

    document.cookie = `locale=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    startTransition(() => {
      window.location.reload();
    });
  }

  return (
    <label className="relative inline-flex h-10 items-center">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        title={label}
        value={locale}
        disabled={pending}
        onChange={(event) => handleChange(event.target.value)}
        className="h-10 w-14 cursor-pointer appearance-none rounded-lg border border-zinc-300 bg-white px-3 text-center text-lg shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/20 disabled:cursor-wait disabled:opacity-60"
      >
        {locales.map((availableLocale) => (
          <option key={availableLocale} value={availableLocale}>
            {languageFlags[availableLocale]}
          </option>
        ))}
      </select>
    </label>
  );
}
