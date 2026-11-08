"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/access";
import { actorContext, withAudit } from "@/lib/audit";
import { lockEmployee } from "@/lib/attendance";
export async function deleteUser(formData: FormData) {
  const manager = await requireManager();
  const id = String(formData.get("id") || "");
  if (!id || id === manager.id)
    throw new Error(
      "Das eigene Konto kann nicht deaktiviert werden. / Cannot deactivate your own account.",
    );
  await withAudit(
    actorContext(
      manager,
      "USER_DEACTIVATED",
      "Konto deaktiviert; Zeitnachweise bleiben erhalten / Account deactivated; attendance retained",
    ),
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`users:${manager.pharmacyId}`}, 0))`;
      await lockEmployee(tx, id);
      const user = await tx.user.findFirst({
        where: { id, pharmacyId: manager.pharmacyId, active: true },
      });
      if (!user) throw new Error("Benutzer nicht gefunden / User not found");
      const open = await tx.timeEntry.findFirst({
        where: {
          pharmacyId: manager.pharmacyId,
          userId: id,
          clockIn: { not: null },
          clockOut: null,
          voidedAt: null,
        },
      });
      if (open)
        throw new Error(
          "Offene Arbeitszeit zuerst abschließen. / Close the open work session first.",
        );
      if (
        user.role === "ADMIN" &&
        (await tx.user.count({
          where: {
            pharmacyId: manager.pharmacyId,
            role: "ADMIN",
            active: true,
          },
        })) <= 1
      )
        throw new Error(
          "Letzte Leitung kann nicht deaktiviert werden / Cannot deactivate last manager",
        );
      await tx.user.update({
        where: { id },
        data: { active: false, sessionVersion: { increment: 1 } },
      });
    },
  );
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  redirect("/dashboard-admin/team?user=deleted");
}

export async function reactivateUser(formData: FormData) {
  const manager = await requireManager();
  const id = String(formData.get("id") || "");
  await withAudit(actorContext(manager, "USER_REACTIVATED"), async (tx) => {
    await lockEmployee(tx, id);
    const result = await tx.user.updateMany({
      where: { id, pharmacyId: manager.pharmacyId, active: false },
      data: { active: true, sessionVersion: { increment: 1 } },
    });
    if (result.count !== 1)
      throw new Error("Konto nicht gefunden / Account not found");
  });
  revalidatePath("/dashboard-admin");
  revalidatePath("/dashboard-admin/team");
  redirect("/dashboard-admin/team?user=updated");
}
