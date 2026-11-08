import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/access";
import { actorContext, withAudit } from "@/lib/audit";
import { pinLookup, validNewPin } from "@/lib/security";
import { lockEmployee } from "@/lib/attendance";
import { hashPassword } from "@/lib/password";

export type UserActionState = {
  status: "idle" | "success" | "error";
  message: string;
};
export async function saveUser(
  formData: FormData,
  updating: boolean,
): Promise<UserActionState> {
  const manager = await requireManager();
  const id = updating ? String(formData.get("id") || "") : "";
  const name = String(formData.get("name") || "").trim();
  const username = String(formData.get("username") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "EMPLOYEE");
  const pin = String(formData.get("employeeCode") || "").trim();
  const canClock =
    formData.get("canClock") === "on" || formData.get("canClock") === "true";
  const hoursInput = String(formData.get("weeklyTargetHours") || "40");
  const hours = Number(hoursInput);
  const error = (message: string): UserActionState => ({
    status: "error",
    message,
  });
  if (
    name.length < 2 ||
    name.length > 100 ||
    !/^[a-z0-9._-]{3,80}$/.test(username)
  )
    return error(
      "Name: 2–100 Zeichen; Benutzername: 3–80 Buchstaben/Ziffern, . _ -. / Check name and username.",
    );
  if (
    (role !== "ADMIN" && role !== "EMPLOYEE") ||
    !Number.isFinite(hours) ||
    hours < 0 ||
    hours > 168
  )
    return error(
      "Rolle oder Wochenstunden ungültig. / Invalid role or weekly hours.",
    );
  if (
    (!updating || password) &&
    (password.length < 12 || password.length > 256)
  )
    return error("Passwort: 12–256 Zeichen. / Password: 12–256 characters.");
  if (pin && !validNewPin(pin))
    return error(
      "Neue Codes müssen 4–6 Ziffern haben. / New PINs must have 4–6 digits.",
    );
  try {
    await withAudit(
      actorContext(manager, updating ? "USER_UPDATED" : "USER_CREATED"),
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`users:${manager.pharmacyId}`}, 0))`;
        if (id) await lockEmployee(tx, id);
        const current = updating
          ? await tx.user.findFirst({
              where: { id, pharmacyId: manager.pharmacyId },
            })
          : null;
        if (updating && !current)
          throw new Error("Benutzer nicht gefunden / User not found");
        if (
          current?.canClock &&
          !canClock &&
          (await tx.timeEntry.findFirst({
            where: {
              userId: id,
              pharmacyId: manager.pharmacyId,
              clockIn: { not: null },
              clockOut: null,
              voidedAt: null,
            },
          }))
        )
          throw new Error(
            "Offene Arbeitszeit zuerst abschließen. / Close the open work session first.",
          );
        if (canClock && !pin && !current?.pinHash && !current?.employeeCode)
          throw new Error(
            "Für die Zeiterfassung ist ein Code erforderlich. / Attendance requires a PIN.",
          );
        const duplicate = await tx.user.findFirst({
          where: {
            pharmacyId: manager.pharmacyId,
            ...(id ? { id: { not: id } } : {}),
            username: { equals: username, mode: "insensitive" },
          },
          select: { id: true },
        });
        if (duplicate)
          throw new Error(
            "Benutzername bereits vergeben / Username already used",
          );
        if (pin) {
          const duplicatePin = await tx.user.findFirst({
            where: {
              pharmacyId: manager.pharmacyId,
              ...(id ? { id: { not: id } } : {}),
              OR: [
                { codeLookup: pinLookup(manager.pharmacyId, pin) },
                { employeeCode: pin },
              ],
            },
            select: { id: true },
          });
          if (duplicatePin)
            throw new Error("Code bereits vergeben / PIN already used");
        }
        if (current?.role === "ADMIN" && role !== "ADMIN" && current.active) {
          const count = await tx.user.count({
            where: {
              pharmacyId: manager.pharmacyId,
              role: "ADMIN",
              active: true,
            },
          });
          if (count <= 1)
            throw new Error(
              "Mindestens eine aktive Leitung muss erhalten bleiben. / Keep at least one active manager.",
            );
        }
        const data = {
          name,
          username,
          role: role as "ADMIN" | "EMPLOYEE",
          canClock,
          weeklyTargetMinutes: Math.round(hours * 60),
          ...(password ? { password: await hashPassword(password) } : {}),
          ...(pin
            ? {
                pinHash: await bcrypt.hash(pin, 12),
                codeLookup: pinLookup(manager.pharmacyId, pin),
                employeeCode: null,
              }
            : {}),
        };
        if (current)
          await tx.user.update({
            where: { id: current.id },
            data: {
              ...data,
              sessionVersion:
                password || role !== current.role
                  ? { increment: 1 }
                  : undefined,
            },
          });
        else
          await tx.user.create({
            data: {
              ...data,
              pharmacyId: manager.pharmacyId,
              password: data.password!,
            },
          });
      },
    );
    return { status: "success", message: "Gespeichert / Saved" };
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.includes("prisma") &&
      !error.message.includes("Invalid")
    )
      return { status: "error", message: error.message.slice(0, 180) };
    return {
      status: "error",
      message:
        "Speichern fehlgeschlagen. Benutzername/Code prüfen. / Save failed. Check username/PIN.",
    };
  }
}
export async function assertScopedUser(id: string, pharmacyId: string) {
  return prisma.user.findFirst({
    where: { id, pharmacyId },
    select: { id: true },
  });
}
