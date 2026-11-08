"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { hasLocale } from "next-intl";
import { locales, type AppLocale } from "@/i18n/locales";
import { getViewer } from "@/lib/access";
import { getTerminalDevice } from "@/lib/devices";
import { getPharmacy } from "@/lib/pharmacy";
import { actorContext, auditEvent } from "@/lib/audit";

export async function setUserLocale(nextLocale: AppLocale) {
  if (!hasLocale(locales, nextLocale)) {
    return;
  }

  const store = await cookies();
  if (store.get("locale")?.value !== nextLocale) {
    const user = await getViewer();
    const device = user ? null : await getTerminalDevice();
    if (user || device) {
      const pharmacy = await getPharmacy();
      await auditEvent(
        user
          ? actorContext(user)
          : {
              pharmacyId: pharmacy.id,
              actorName: `Terminal · ${device!.name}`,
            },
        {
          action: "PREFERENCE_LANGUAGE_CHANGED",
          entityType: "Preference",
          summary: "Sprache geändert / Language changed",
          metadata: { locale: nextLocale },
        },
      );
    }
  }

  store.set("locale", nextLocale, {
    maxAge: 31536000,
    path: "/",
    sameSite: "lax",
  });

  refresh();
}
