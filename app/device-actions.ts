"use server";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { withAudit, auditEvent, actorContext } from "@/lib/audit";
import { DEVICE_COOKIE } from "@/lib/devices";
import { newToken, tokenHash } from "@/lib/security";
import {
  consumePersistentRateLimit,
  getClientIpFromHeaders,
} from "@/lib/rate-limit";

export type DeviceActionState = {
  status: "idle" | "success" | "error";
  message: string;
  pairingCode?: string;
};
export async function createDevice(
  _previous: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  const manager = await requireManager();
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2 || name.length > 80)
    return {
      status: "error",
      message: "Gerätename: 2–80 Zeichen. / Device name: 2–80 characters.",
    };
  const pairingCode = randomBytes(6).toString("hex").toUpperCase();
  await withAudit(actorContext(manager, "DEVICE_CREATED"), (tx) =>
    tx.device.create({
      data: {
        pharmacyId: manager.pharmacyId,
        name,
        pairingHash: tokenHash(pairingCode),
        pairingExpiresAt: new Date(Date.now() + 10 * 60_000),
      },
    }),
  );
  revalidatePath("/dashboard-admin/settings");
  return {
    status: "success",
    message:
      "Code ist 10 Minuten gültig und wird nur hier angezeigt. / Code valid for 10 minutes; displayed only here.",
    pairingCode,
  };
}
export async function revokeDevice(formData: FormData) {
  const manager = await requireManager();
  const id = String(formData.get("id") || "");
  await withAudit(actorContext(manager, "DEVICE_REVOKED"), async (tx) => {
    const result = await tx.device.updateMany({
      where: { id, pharmacyId: manager.pharmacyId, revokedAt: null },
      data: {
        revokedAt: new Date(),
        tokenHash: null,
        pairingHash: null,
        pairingExpiresAt: null,
      },
    });
    if (!result.count)
      throw new Error("Gerät nicht gefunden / Device not found");
  });
  revalidatePath("/dashboard-admin/settings");
}
export async function pairTerminal(
  _previous: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  const pharmacy = await getPharmacy();
  const context = {
    pharmacyId: pharmacy.id,
    actorName: "Terminal-Kopplung / Terminal pairing",
  };
  const limit = await consumePersistentRateLimit(
    `pair:${pharmacy.id}:${getClientIpFromHeaders(await headers())}`,
    { maxRequests: 8, windowMs: 60_000 },
  );
  if (!limit.allowed) {
    if (limit.firstBlocked)
      await auditEvent(context, {
        action: "DEVICE_PAIRING_BLOCKED",
        entityType: "Security",
        summary: "Gerätekopplung begrenzt / Device pairing throttled",
      });
    return {
      status: "error",
      message: "Bitte eine Minute warten. / Wait one minute.",
    };
  }
  const code = String(formData.get("pairingCode") || "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
  if (!/^[A-F0-9]{12}$/.test(code))
    return {
      status: "error",
      message: "Gültigen Kopplungscode eingeben. / Enter a valid pairing code.",
    };
  const token = newToken();
  const device = await withAudit(
    { ...context, action: "DEVICE_PAIRED" },
    async (tx) => {
      const result = await tx.device.updateMany({
        where: {
          pharmacyId: pharmacy.id,
          pairingHash: tokenHash(code),
          pairingExpiresAt: { gt: new Date() },
          revokedAt: null,
          pairedAt: null,
        },
        data: {
          tokenHash: tokenHash(token),
          pairedAt: new Date(),
          pairingHash: null,
          pairingExpiresAt: null,
        },
      });
      return result.count > 0;
    },
  );
  if (!device) {
    await auditEvent(context, {
      action: "DEVICE_PAIRING_FAILED",
      entityType: "Security",
      summary:
        "Ungültiger oder abgelaufener Kopplungscode / Invalid or expired pairing code",
    });
    return {
      status: "error",
      message: "Code ungültig oder abgelaufen. / Code invalid or expired.",
    };
  }
  (await cookies()).set(DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  });
  redirect("/terminal");
}
