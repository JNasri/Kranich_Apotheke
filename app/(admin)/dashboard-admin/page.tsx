import { getLocale } from "next-intl/server";
import { HomeWidgets } from "@/components/home/home-widgets";
import { SignInDestinationReady } from "@/components/auth/sign-in-transition";
import { readHomeOverview } from "@/components/home/queries";
import styles from "@/components/home/home.module.css";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";

export default async function AdminDashboard() {
  const manager = await requireManager();
  const [locale, overview] = await Promise.all([
    getLocale(),
    readHomeOverview(manager.pharmacyId),
  ]);
  await auditEvent(actorContext(manager), {
    action: "HOME_VIEWED",
    entityType: "Home",
    summary: "Viewed manager Home",
  });
  return (
    <main className={`page-shell ${styles.home}`}>
      <SignInDestinationReady pathname="/dashboard-admin" />
      <header className={styles.heading}>
        <h1>Home</h1>
        <p className={styles.greeting}>
          {locale === "de" ? "Willkommen" : "Welcome"}, {manager.name}.
        </p>
      </header>
      <HomeWidgets
        key={overview.serverNow}
        overview={overview}
        de={locale === "de"}
      />
    </main>
  );
}
