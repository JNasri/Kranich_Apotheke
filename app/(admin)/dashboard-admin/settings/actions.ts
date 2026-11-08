"use server";
import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/access";
import { actorContext, withAudit } from "@/lib/audit";

export type SettingsState = {
  status: "idle" | "success" | "error";
  message: string;
};
export async function savePharmacy(
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const manager = await requireManager();
  const name = String(form.get("name") || "").trim();
  const location = String(form.get("location") || "").trim();
  const logoUrl = String(form.get("logoUrl") || "").trim();
  if (
    name.length < 2 ||
    name.length > 100 ||
    location.length < 2 ||
    location.length > 100
  )
    return {
      status: "error",
      message:
        "Name und Standort: 2–100 Zeichen. / Name and location: 2–100 characters.",
    };
  if (
    logoUrl &&
    (logoUrl.length > 500 ||
      !(
        /^\/[a-zA-Z0-9/_.,-]+$/.test(logoUrl) ||
        /^https:\/\/[^\s]+$/.test(logoUrl)
      ))
  )
    return {
      status: "error",
      message:
        "Logo: HTTPS-URL oder lokaler /Pfad. / Logo: HTTPS URL or local /path.",
    };
  await withAudit(actorContext(manager, "PHARMACY_UPDATED"), (tx) =>
    tx.pharmacy.update({
      where: { id: manager.pharmacyId },
      data: {
        name,
        location,
        logoUrl: logoUrl || null,
        showPresence: form.get("showPresence") === "on",
      },
    }),
  );
  revalidatePath("/", "layout");
  return {
    status: "success",
    message: "Einstellungen gespeichert. / Settings saved.",
  };
}
