import { requireManager } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { PortalShell } from "@/components/layout/portal-shell";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [, pharmacy] = await Promise.all([requireManager(), getPharmacy()]);
  return (
    <PortalShell manager pharmacy={pharmacy}>
      {children}
    </PortalShell>
  );
}
