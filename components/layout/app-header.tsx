import { getLocale } from "next-intl/server";
import { LogoutButton } from "@/components/buttons/logout-button";
import { LanguageSwitcher } from "./language-switcher";
import { LiveClock } from "./live-clock";

export async function AppHeader({ pharmacyName }: { pharmacyName: string }) {
  const de = (await getLocale()) === "de";
  return (
    <header className="portal-header">
      <div className="header-identity">
        <strong className="header-pharmacy" title={pharmacyName}>
          {pharmacyName}
        </strong>
        <span className="header-divider" aria-hidden="true">
          |
        </span>
        <LiveClock initialTime={new Date().toISOString()} />
      </div>
      <div className="header-tools">
        <LanguageSwitcher label={de ? "Sprache wechseln" : "Change language"} />
        <LogoutButton
          label={de ? "Abmelden" : "Sign out"}
          className="header-logout"
        />
      </div>
    </header>
  );
}
