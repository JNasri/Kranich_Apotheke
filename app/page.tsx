import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LogIn, Monitor } from "lucide-react";
import { getLocale } from "next-intl/server";
import { Brand } from "@/components/layout/brand";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import styles from "./welcome.module.css";

export const metadata: Metadata = {
  title: "Kranich Apotheke",
};

export default async function Home() {
  const de = (await getLocale()) === "de";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Brand name="Kranich Apotheke" />
        <LanguageSwitcher label={de ? "Sprache wechseln" : "Change language"} />
      </header>
      <main className={styles.main}>
        <section className={styles.welcome} aria-labelledby="welcome-title">
          <h1 id="welcome-title">{de ? "Willkommen." : "Welcome."}</h1>
          <p>
            {de
              ? "Zeiterfassung und Teamverwaltung."
              : "Time tracking and team management."}
          </p>
          <nav className={styles.actions} aria-label={de ? "Zugang" : "Access"}>
            <Link href="/login" className={styles.primary}>
              <LogIn size={22} aria-hidden="true" />
              <span>{de ? "Anmelden" : "Sign in"}</span>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            <Link href="/terminal" className={styles.secondary}>
              <Monitor size={22} aria-hidden="true" />
              <span>{de ? "Zeitterminal" : "Time terminal"}</span>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
          </nav>
        </section>
      </main>
    </div>
  );
}
