"use client";

import { useLocale } from "next-intl";
import { TerminalPairingForm } from "@/components/clock/terminal-pairing-form";
import { TerminalPin } from "@/components/clock/terminal-pin";
import {
  useTerminalSnapshot,
  type TerminalSnapshot,
} from "@/components/clock/use-terminal-snapshot";
import styles from "@/components/clock/terminal.module.css";

type EmployeeClockProps = {
  initialSnapshot: TerminalSnapshot | null;
  initialSyncedAt: string | null;
  portalHref: string;
};

export function EmployeeClock({
  initialSnapshot,
  initialSyncedAt,
  portalHref,
}: EmployeeClockProps) {
  const de = useLocale() === "de";
  const { snapshot, connection, refresh } = useTerminalSnapshot(
    initialSnapshot,
    initialSyncedAt,
  );

  if (connection === "unpaired")
    return <TerminalPairingForm wasDisconnected portalHref={portalHref} />;

  return (
    <div className={styles.workspace}>
      <section
        aria-labelledby="terminal-presence-title"
        className={styles.presencePanel}
      >
        <div className={styles.presenceHeading}>
          <h1 id="terminal-presence-title" className={styles.heading}>
            {de ? "Anwesend" : "Present"}
          </h1>
          {snapshot?.showPresence ? (
            <span className={styles.presenceCount}>
              {snapshot.employees.length}
            </span>
          ) : null}
        </div>

        {!snapshot ? (
          <p className={styles.emptyState}>
            {de ? "Anwesenheit wird geladen …" : "Loading attendance …"}
          </p>
        ) : !snapshot.showPresence ? (
          <p className={styles.emptyState}>
            {de
              ? "Anwesenheitsanzeige deaktiviert."
              : "Attendance display disabled."}
          </p>
        ) : snapshot.employees.length === 0 ? (
          <p className={styles.emptyState}>
            {de ? "Niemand eingestempelt." : "No one is clocked in."}
          </p>
        ) : (
          <ul
            className={styles.presenceList}
            aria-label={
              de ? "Anwesende Mitarbeitende" : "Employees currently present"
            }
            tabIndex={0}
          >
            {snapshot.employees.map((employee) => (
              <li key={employee.id} className={styles.person}>
                <span className={styles.personName} title={employee.name}>
                  {employee.name}
                </span>
              </li>
            ))}
          </ul>
        )}

        {connection !== "connected" ? (
          <p
            className={styles.connectionWarning}
            role="status"
            aria-live="polite"
          >
            {connection === "offline"
              ? de
                ? "Offline. Buchungen derzeit nicht möglich."
                : "Offline. Clocking is unavailable."
              : de
                ? "Verbindung unterbrochen. Anwesenheit möglicherweise veraltet."
                : "Connection interrupted. Attendance may be out of date."}
          </p>
        ) : null}
      </section>

      <TerminalPin
        available={connection !== "offline"}
        onRecorded={() => {
          void refresh();
        }}
      />
    </div>
  );
}
