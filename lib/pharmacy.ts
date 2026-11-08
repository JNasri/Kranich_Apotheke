import { cache } from "react";
import { prisma } from "@/lib/prisma";

/** An installation serves exactly one pharmacy business. Host headers never select a database. */
export const getPharmacy = cache(async () => {
  const slug = process.env.PHARMACY_SLUG || "apotheke";
  const pharmacy = await prisma.pharmacy.findUnique({ where: { slug } });
  if (!pharmacy)
    throw new Error(
      "Pharmacy not configured. Run the documented database migration and onboarding.",
    );
  return pharmacy;
});
