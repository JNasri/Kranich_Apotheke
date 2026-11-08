"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { pairTerminal, type DeviceActionState } from "@/app/device-actions";
import { terminalMessage } from "@/components/clock/terminal-messages";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import styles from "@/components/clock/terminal.module.css";

const initialState: DeviceActionState = { status: "idle", message: "" };

export function TerminalPairingForm({
  wasDisconnected = false,
  portalHref = "/login",
}: {
  wasDisconnected?: boolean;
  portalHref?: string;
}) {
  const de = useLocale() === "de";
  const [state, formAction, pending] = useActionState(
    pairTerminal,
    initialState,
  );

  return (
    <section
      className={styles.pairing}
      aria-labelledby="terminal-pairing-title"
    >
      <div className={styles.pairingCard}>
        <div className={styles.pairingHeading}>
          <h1 id="terminal-pairing-title" className={styles.heading}>
            {de ? "Terminal koppeln" : "Pair terminal"}
          </h1>
          <LanguageSwitcher
            label={de ? "Sprache wechseln" : "Change language"}
            compact
          />
        </div>
        <p className={styles.pairingDescription}>
          {wasDisconnected
            ? de
              ? "Dieses Gerät wurde getrennt. Bitte einen neuen Kopplungscode aus der Geräteverwaltung eingeben."
              : "This device was disconnected. Enter a new pairing code from device settings."
            : de
              ? "Den Kopplungscode erhalten Sie von Ihrer Apothekenleitung."
              : "Your pharmacy manager can provide the pairing code."}
        </p>
        <form action={formAction} aria-busy={pending}>
          <fieldset disabled={pending} className={styles.pairingFields}>
            <label
              htmlFor="terminal-pairing-code"
              className={styles.pairingLabel}
            >
              {de ? "Kopplungscode" : "Pairing code"}
            </label>
            <input
              id="terminal-pairing-code"
              name="pairingCode"
              type="text"
              className={styles.pairingInput}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              minLength={12}
              maxLength={24}
              aria-describedby={
                state.status === "error"
                  ? "terminal-pairing-help terminal-pairing-error"
                  : "terminal-pairing-help"
              }
              aria-invalid={state.status === "error" || undefined}
            />
            <p id="terminal-pairing-help" className={styles.pairingHelp}>
              {de
                ? "12 Zeichen. Der Code ist 10 Minuten gültig."
                : "12 characters. The code is valid for 10 minutes."}
            </p>
            <div aria-live="polite" aria-atomic="true">
              {state.message ? (
                <p
                  id="terminal-pairing-error"
                  className={styles.error}
                  role={state.status === "error" ? "alert" : "status"}
                >
                  {terminalMessage(state.message, de)}
                </p>
              ) : null}
            </div>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={pending}
            >
              {pending
                ? de
                  ? "Wird verbunden …"
                  : "Connecting …"
                : de
                  ? "Gerät verbinden"
                  : "Connect device"}
              {pending ? (
                <LoaderCircle
                  size={20}
                  className={styles.spinner}
                  aria-hidden="true"
                />
              ) : (
                <ArrowRight size={20} aria-hidden="true" />
              )}
            </button>
          </fieldset>
        </form>
        <Link href={portalHref} prefetch={false} className={styles.portalLink}>
          {de ? "Zum Mitarbeiterportal" : "Open staff portal"}
        </Link>
      </div>
    </section>
  );
}
