import { requireUser } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { PortalShell } from "@/components/layout/portal-shell";

export default async function EmployeeLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [, pharmacy] = await Promise.all([requireUser(), getPharmacy()]);
  return (
    <PortalShell manager={false} pharmacy={pharmacy}>
      {children}
    </PortalShell>
  );
}
