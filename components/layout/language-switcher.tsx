"use client";

import { ChevronDown } from "lucide-react";
import { useLocale } from "next-intl";
import { useState, useTransition } from "react";
import { setUserLocale } from "@/app/locale-actions";
import { locales, type AppLocale } from "@/i18n/locales";

const languageLabels: Record<AppLocale, string> = {
  de: "Deutsch",
  en: "English",
};

export function LanguageSwitcher({ label }: { label: string }) {
  const locale = useLocale() as AppLocale;
  const [optimisticLocale, setOptimisticLocale] = useState<AppLocale | null>(
    null
  );
  const [pending, startTransition] = useTransition();
  const selectedLocale = optimisticLocale ?? locale;

  function isAppLocale(value: string): value is AppLocale {
    return locales.includes(value as AppLocale);
  }

  function handleChange(nextLocale: string) {
    if (!isAppLocale(nextLocale)) {
      return;
    }

    if (nextLocale === selectedLocale) {
      return;
    }

    setOptimisticLocale(nextLocale);

    startTransition(async () => {
      try {
        await setUserLocale(nextLocale);
      } catch {
        setOptimisticLocale(null);
      }
    });
  }

  return (
    <label className="relative inline-flex h-10 items-center">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        title={label}
        value={selectedLocale}
        disabled={pending}
        onChange={(event) => handleChange(event.target.value)}
        className="h-10 w-28 cursor-pointer appearance-none rounded-lg border border-zinc-300 bg-white px-3 pr-8 text-sm font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/20 disabled:cursor-wait disabled:opacity-60"
      >
        {locales.map((availableLocale) => (
          <option key={availableLocale} value={availableLocale}>
            {languageLabels[availableLocale]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500"
      />
    </label>
  );
}
