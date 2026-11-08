import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getPharmacy } from "@/lib/pharmacy";
import { tokenHash } from "@/lib/security";

export const DEVICE_COOKIE = "apotheke-terminal";
export async function getTerminalDevice() {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const pharmacy = await getPharmacy();
  return prisma.device.findFirst({
    where: {
      pharmacyId: pharmacy.id,
      tokenHash: tokenHash(token),
      revokedAt: null,
      pairedAt: { not: null },
    },
  });
}
