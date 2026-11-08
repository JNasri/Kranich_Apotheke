"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import {
  ClipboardCheck,
  Clock3,
  LayoutDashboard,
  ScrollText,
  Settings2,
  ChartNoAxesCombined,
  ShieldCheck,
  Users,
} from "lucide-react";

export function PortalNav({ manager }: { manager: boolean }) {
  const path = usePathname();
  const de = useLocale() === "de";
  const links = manager
    ? [
        {
          href: "/dashboard-admin",
          label: "Home",
          icon: LayoutDashboard,
        },
        {
          href: "/dashboard-admin/team",
          label: "Team",
          icon: Users,
        },
        {
          href: "/dashboard-admin/requests",
          label: de ? "Anfragen" : "Requests",
          icon: ClipboardCheck,
        },
        {
          href: "/dashboard-admin/reports",
          label: de ? "Auswertungen" : "Reports",
          icon: ChartNoAxesCombined,
        },
        {
          href: "/dashboard-admin/audit",
          label: de ? "Änderungsprotokoll" : "Audit trail",
          icon: ScrollText,
        },
        {
          href: "/dashboard-admin/settings",
          label: de ? "Einstellungen" : "Settings",
          icon: Settings2,
        },
        {
          href: "/account",
          label: de ? "Mein Konto" : "My account",
          icon: ShieldCheck,
        },
      ]
    : [
        {
          href: "/dashboard-employee",
          label: de ? "Meine Zeit" : "My time",
          icon: Clock3,
        },
        {
          href: "/dashboard-employee/requests",
          label: de ? "Meine Anfragen" : "My requests",
          icon: ClipboardCheck,
        },
        {
          href: "/account",
          label: de ? "Mein Konto" : "My account",
          icon: ShieldCheck,
        },
      ];
  return (
    <nav
      className={`portal-nav${manager ? "" : " employee-nav"}`}
      aria-label={de ? "Hauptnavigation" : "Main navigation"}
    >
      {links.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/dashboard-admin"
            ? path === href
            : href === "/dashboard-admin/team"
              ? path === href || path.startsWith("/dashboard-admin/users")
              : href === "/dashboard-employee"
                ? path === href
                : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={active ? "nav-link is-active" : "nav-link"}
          >
            <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
            <span>{label}</span>
            {active ? <span className="nav-indicator" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
