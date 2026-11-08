"use client";
import { useActionState } from "react";
import { useLocale } from "next-intl";
import {
  savePharmacy,
  type SettingsState,
} from "@/app/(admin)/dashboard-admin/settings/actions";
import { createDevice, type DeviceActionState } from "@/app/device-actions";

export function PharmacySettings({
  pharmacy,
}: {
  pharmacy: {
    name: string;
    location: string;
    logoUrl: string | null;
    showPresence: boolean;
  };
}) {
  const de = useLocale() === "de";
  const [state, action, pending] = useActionState(savePharmacy, {
    status: "idle",
    message: "",
  } as SettingsState);
  return (
    <form action={action} className="panel grid gap-5 p-6">
      <div>
        <h2 className="text-xl font-semibold">
          {de ? "Apotheke" : "Pharmacy"}
        </h2>
      </div>
      <label className="field">
        {de ? "Apothekenname" : "Pharmacy name"}
        <input
          className="input"
          name="name"
          defaultValue={pharmacy.name}
          minLength={2}
          maxLength={100}
          required
        />
      </label>
      <label className="field">
        {de ? "Standort" : "Location"}
        <input
          className="input"
          name="location"
          defaultValue={pharmacy.location}
          minLength={2}
          maxLength={100}
          required
        />
      </label>
      <label className="field">
        {de ? "Logo-URL (optional)" : "Logo URL (optional)"}
        <input
          className="input"
          name="logoUrl"
          defaultValue={pharmacy.logoUrl || ""}
          maxLength={500}
          placeholder="https://…"
        />
        <span className="text-sm text-stone-500">
          {de
            ? "Ein Bild aus Ihrer eigenen HTTPS-Domain oder ein lokaler /Pfad."
            : "An image on your own HTTPS domain or a local /path."}
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="showPresence"
          defaultChecked={pharmacy.showPresence}
          className="mt-1 accent-brand"
        />
        <span>
          {de
            ? "Aktuell arbeitende Mitarbeitende am Terminal anzeigen. Terminal nur im Personalbereich aufstellen."
            : "Show working employees on the terminal. Place the terminal in the staff area."}
        </span>
      </label>
      <p className="text-sm text-stone-500">
        {de ? "Zeitzone: Europe/Berlin" : "Time zone: Europe/Berlin"}
      </p>
      {state.message ? (
        <p
          role="status"
          className={
            state.status === "error" ? "text-brand-strong" : "text-stone-800"
          }
        >
          {state.message}
        </p>
      ) : null}
      <button className="btn button" disabled={pending}>
        {pending
          ? de
            ? "Speichern…"
            : "Saving…"
          : de
            ? "Einstellungen speichern"
            : "Save settings"}
      </button>
    </form>
  );
}

export function DeviceRegistration() {
  const de = useLocale() === "de";
  const [state, action, pending] = useActionState(createDevice, {
    status: "idle",
    message: "",
  } as DeviceActionState);
  return (
    <form action={action} className="panel grid gap-5 p-6">
      <div>
        <h2 className="text-xl font-semibold">
          {de ? "Terminal koppeln" : "Pair a terminal"}
        </h2>
      </div>
      <p className="text-sm text-stone-600">
        {de
          ? "Kopplungscode auf dem Gerät unter /terminal eingeben."
          : "Enter the pairing code at /terminal on the device."}
      </p>
      <label className="field">
        {de ? "Gerätename" : "Device name"}
        <input
          className="input"
          name="name"
          required
          minLength={2}
          maxLength={80}
          placeholder={de ? "Terminal · Personalraum" : "Terminal · Staff room"}
        />
      </label>
      {state.pairingCode ? (
        <div className="rounded-lg border border-stone-200 bg-stone-50 p-5">
          <p className="font-medium">
            {de ? "Einmaliger Kopplungscode" : "One-time pairing code"}
          </p>
          <p className="mt-3 break-all font-mono text-3xl tracking-widest">
            {state.pairingCode}
          </p>
        </div>
      ) : null}
      {state.message ? (
        <p role="status" className="text-sm">
          {state.message}
        </p>
      ) : null}
      <button className="btn button" disabled={pending}>
        {pending
          ? de
            ? "Erstellen…"
            : "Creating…"
          : de
            ? "Kopplungscode erstellen"
            : "Create pairing code"}
      </button>
    </form>
  );
}
