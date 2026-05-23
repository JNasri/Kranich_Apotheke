"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { hasLocale } from "next-intl";
import { locales, type AppLocale } from "@/i18n/locales";

export async function setUserLocale(nextLocale: AppLocale) {
  if (!hasLocale(locales, nextLocale)) {
    return;
  }

  const store = await cookies();

  store.set("locale", nextLocale, {
    maxAge: 31536000,
    path: "/",
    sameSite: "lax",
  });

  refresh();
}
