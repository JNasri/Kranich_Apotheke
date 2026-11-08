"use client";

import { useLocale } from "next-intl";
import styles from "./loading-banner.module.css";

type LoadingBannerProps = {
  context?: "sign-in" | "login" | "workspace";
  overlay?: boolean;
};

export function LoadingBanner({
  context = "workspace",
  overlay = false,
}: LoadingBannerProps) {
  const de = useLocale() === "de";
  const label =
    context === "sign-in"
      ? de
        ? "Anmeldung läuft…"
        : "Signing in…"
      : context === "login"
        ? de
          ? "Anmeldung wird geladen…"
          : "Loading sign-in…"
        : de
          ? "Startseite wird geladen…"
          : "Loading home…";

  return (
    <div
      className={overlay ? styles.overlay : styles.route}
      data-sign-in-loading={overlay ? "true" : undefined}
      data-route-loading={!overlay ? "true" : undefined}
    >
      <div
        className={styles.banner}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span className={styles.spinner} aria-hidden="true" />
        <div className={styles.copy}>
          <p className={styles.label}>{label}</p>
        </div>
      </div>
    </div>
  );
}
