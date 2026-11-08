import { getLocale } from "next-intl/server";
import { requireManager } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { prisma } from "@/lib/prisma";
import { auditEvent, actorContext } from "@/lib/audit";
import {
  PharmacySettings,
  DeviceRegistration,
} from "@/components/settings/pharmacy-settings";
import { revokeDevice } from "@/app/device-actions";

export default async function SettingsPage() {
  const manager = await requireManager();
  const [pharmacy, locale, devices] = await Promise.all([
    getPharmacy(),
    getLocale(),
    prisma.device.findMany({
      where: { pharmacyId: manager.pharmacyId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        name: true,
        createdAt: true,
        pairedAt: true,
        revokedAt: true,
        pairingExpiresAt: true,
      },
    }),
  ]);
  const de = locale === "de";
  await auditEvent(actorContext(manager), {
    action: "SETTINGS_VIEWED",
    entityType: "Pharmacy",
    summary: "Einstellungen eingesehen / Settings viewed",
  });
  return (
    <main className="page-shell">
      <header className="page-heading">
        <div>
          <h1>{de ? "Einstellungen" : "Settings"}</h1>
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <PharmacySettings
          pharmacy={{
            name: pharmacy.name,
            location: pharmacy.location,
            logoUrl: pharmacy.logoUrl,
            showPresence: pharmacy.showPresence,
          }}
        />
        <DeviceRegistration />
      </div>
      <section className="panel mt-6 overflow-hidden">
        <div className="p-6">
          <h2 className="text-xl font-semibold">
            {de ? "Registrierte Geräte" : "Registered devices"}
          </h2>
          <p className="mt-2 text-sm text-stone-500">
            {de
              ? "Widerrufen beendet den Terminalzugriff sofort."
              : "Revocation immediately ends terminal access."}
          </p>
        </div>
        {devices.length ? (
          <div className="divide-y divide-stone-200">
            {devices.map((device) => (
              <div
                key={device.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-4"
              >
                <div>
                  <p className="font-semibold">{device.name}</p>
                  <p className="text-sm text-stone-500">
                    {device.revokedAt
                      ? de
                        ? "Widerrufen"
                        : "Revoked"
                      : device.pairedAt
                        ? de
                          ? "Gekoppelt"
                          : "Paired"
                        : device.pairingExpiresAt &&
                            device.pairingExpiresAt < new Date()
                          ? de
                            ? "Code abgelaufen"
                            : "Code expired"
                          : de
                            ? "Wartet auf Kopplung"
                            : "Awaiting pairing"}{" "}
                    ·{" "}
                    {device.createdAt.toLocaleDateString(locale, {
                      timeZone: "Europe/Berlin",
                    })}
                  </p>
                </div>
                {!device.revokedAt ? (
                  <form action={revokeDevice}>
                    <input type="hidden" name="id" value={device.id} />
                    <button
                      aria-label={`${de ? "Zugriff widerrufen" : "Revoke access"} ${device.name}`}
                      className="btn button border border-brand-border bg-white! text-brand-strong!"
                    >
                      {de ? "Zugriff widerrufen" : "Revoke access"}
                    </button>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="px-6 pb-6 text-stone-500">
            {de
              ? "Noch kein Terminal registriert."
              : "No terminal registered yet."}
          </p>
        )}
      </section>
    </main>
  );
}
