import { getTerminalSnapshot } from "@/app/clock-actions";
import { EmployeeClock } from "@/components/clock/employee-clock";
import { TerminalPairingForm } from "@/components/clock/terminal-pairing-form";
import { getViewer } from "@/lib/access";
import { getTerminalDevice } from "@/lib/devices";
import styles from "@/components/clock/terminal.module.css";

export default async function TerminalPage() {
  const [device, viewer] = await Promise.all([
    getTerminalDevice(),
    getViewer(),
  ]);
  const snapshot = device
    ? await getTerminalSnapshot().catch(() => null)
    : null;
  const portalHref = viewer
    ? viewer.role === "ADMIN"
      ? "/dashboard-admin"
      : "/dashboard-employee"
    : "/login";

  return (
    <main className={styles.page}>
      {device ? (
        <EmployeeClock
          key={device.id}
          initialSnapshot={snapshot}
          initialSyncedAt={snapshot ? new Date().toISOString() : null}
          portalHref={portalHref}
        />
      ) : (
        <TerminalPairingForm portalHref={portalHref} />
      )}
    </main>
  );
}
