import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPharmacy } from "@/lib/pharmacy";

export const getViewer = cache(async () => {
  const session = await auth();
  const identity = session?.user as
    { id?: string; pharmacyId?: string; sessionVersion?: number } | undefined;
  if (!identity?.id) return null;
  const pharmacy = await getPharmacy();
  if (identity.pharmacyId !== pharmacy.id) return null;
  const user = await prisma.user.findFirst({
    where: { id: identity.id, pharmacyId: pharmacy.id, active: true },
    select: {
      id: true,
      name: true,
      username: true,
      pharmacyId: true,
      role: true,
      active: true,
      canClock: true,
      weeklyTargetMinutes: true,
      sessionVersion: true,
      createdAt: true,
    },
  });
  if (!user || user.sessionVersion !== identity.sessionVersion) return null;
  return user;
});

export async function requireUser() {
  const user = await getViewer();
  if (!user) redirect("/login");
  return user;
}
export async function requireManager() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/dashboard-employee");
  return user;
}
