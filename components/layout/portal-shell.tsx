import Link from "next/link";
import { Monitor, ArrowUpRight } from "lucide-react";
import { getLocale } from "next-intl/server";
import { Brand } from "./brand";
import { AppHeader } from "./app-header";
import { PortalNav } from "./portal-nav";
import { PortalContent } from "./portal-content";
import { NavigationAudit } from "@/components/audit/navigation-audit";
import { APP_NAME } from "@/lib/branding";

export async function PortalShell({
  children,
  manager,
  pharmacy,
}: {
  children: React.ReactNode;
  manager: boolean;
  pharmacy: { name: string; logoUrl: string | null; location: string };
}) {
  const de = (await getLocale()) === "de";
  return (
    <div className={`portal-shell${manager ? "" : " employee-shell"}`}>
      <NavigationAudit />
      <a className="skip-link" href="#main-content">
        {de ? "Zum Inhalt" : "Skip to content"}
      </a>
      <aside className="portal-sidebar">
        <Link
          className="sidebar-brand"
          href={manager ? "/dashboard-admin" : "/dashboard-employee"}
          aria-label={APP_NAME}
        >
          <Brand name={APP_NAME} logoUrl={pharmacy.logoUrl} />
        </Link>
        <PortalNav manager={manager} />
        <div className="sidebar-bottom">
          <Link href="/terminal" className="terminal-link">
            <Monitor size={18} aria-hidden="true" />
            <span>{de ? "Zeitterminal" : "Time terminal"}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </aside>
      <div className="portal-workspace">
        <AppHeader pharmacyName={pharmacy.name} />
        <PortalContent>{children}</PortalContent>
      </div>
    </div>
  );
}
