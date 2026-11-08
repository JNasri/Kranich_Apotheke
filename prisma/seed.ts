import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { withAudit } from "../lib/audit";
import { pinLookup } from "../lib/security";
import { hashPassword } from "../lib/password";

async function main() {
  const slug = process.env.PHARMACY_SLUG || "apotheke";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("PHARMACY_SLUG must contain lowercase letters, numbers and hyphens.");
  let pharmacy = await prisma.pharmacy.findUnique({ where: { slug } });
  if (!pharmacy) {
    pharmacy = await prisma.pharmacy.create({ data: { slug, name: process.env.PHARMACY_NAME || "Apotheke" } });
  }
  const context = { pharmacyId: pharmacy.id, actorName: "System / Onboarding" };
  const existingManager = await prisma.user.findFirst({ where: { pharmacyId: pharmacy.id, role: "ADMIN", active: true } });
  if (!existingManager) {
    const username = (process.env.BOOTSTRAP_ADMIN_USERNAME || "").trim().toLowerCase();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || "";
    if (!/^[a-z0-9._-]{3,80}$/.test(username) || password.length < 12 || password.length > 256) throw new Error("Set BOOTSTRAP_ADMIN_USERNAME (3–80 characters) and a unique BOOTSTRAP_ADMIN_PASSWORD (12–256 characters). No default credentials are installed.");
    if(process.env.PHARMACY_NAME) await withAudit({...context,action:"PHARMACY_CONFIGURED"},tx=>tx.pharmacy.update({where:{id:pharmacy!.id},data:{name:process.env.PHARMACY_NAME!.trim().slice(0,100)||"Apotheke"}}));
    const hashedPassword=await hashPassword(password);
    await withAudit({ ...context, action: "USER_BOOTSTRAPPED" }, tx => tx.user.create({ data: { pharmacyId: pharmacy!.id, username, name: process.env.BOOTSTRAP_ADMIN_NAME || "Apothekenleitung", password: hashedPassword, role: "ADMIN", canClock: false } }));
    console.log("Initial manager created. Remove BOOTSTRAP_ADMIN_PASSWORD from the deployment environment.");
  } else console.log("Existing manager preserved. No passwords reset.");
  const legacy = await prisma.user.findMany({ where: { pharmacyId: pharmacy.id, employeeCode: { not: null } } });
  for (const user of legacy) {
    await withAudit({ ...context, action: "USER_PIN_UPGRADED" }, tx => tx.user.update({ where: { id: user.id }, data: { employeeCode: null, pinHash: bcrypt.hashSync(user.employeeCode!, 12), codeLookup: pinLookup(pharmacy!.id, user.employeeCode!) } }));
  }
  console.log(`Onboarding complete for ${slug}. Upgraded ${legacy.length} legacy PIN(s).`);
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Onboarding failed"); process.exitCode = 1; }).finally(() => prisma.$disconnect());
