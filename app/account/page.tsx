import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { auditEvent, actorContext } from "@/lib/audit";
import { PortalShell } from "@/components/layout/portal-shell";
import { AccountSecurity } from "@/components/settings/account-security";
export default async function AccountPage() {
  const user = await requireUser();
  const [pharmacy, locale] = await Promise.all([getPharmacy(), getLocale()]);
  await auditEvent(actorContext(user), {
    action: "AUTH_ACCOUNT_VIEWED",
    entityType: "User",
    entityId: user.id,
    summary: "Kontosicherheit eingesehen / Account security viewed",
  });
  const de = locale === "de";
  return (
    <PortalShell manager={user.role === "ADMIN"} pharmacy={pharmacy}>
      <main className="page-shell">
        <header className="page-heading">
          <div>
            <h1>{de ? "Mein Konto" : "My account"}</h1>
          </div>
        </header>
        <AccountSecurity />
      </main>
    </PortalShell>
  );
}
