"use client";

import { useLocale } from "next-intl";
import { useId, useRef, useState, useTransition } from "react";
import { Check, LoaderCircle, RotateCcw } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { setUserLocale } from "@/app/locale-actions";
import { locales, type AppLocale } from "@/i18n/locales";
import { LanguageFlag } from "./language-flag";
import styles from "./language-switcher.module.css";

const languageNames: Record<AppLocale, string> = {
  de: "Deutsch",
  en: "English",
};

type LanguageSwitcherProps = {
  label: string;
  compact?: boolean;
};

export function LanguageSwitcher({
  label,
  compact = false,
}: LanguageSwitcherProps) {
  const locale = useLocale();
  const currentLocale = locales.find((value) => value === locale) ?? "de";
  const de = currentLocale === "de";
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [failedLocale, setFailedLocale] = useState<AppLocale | null>(null);
  const inFlight = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const errorId = useId();
  const failed = failedLocale !== null && failedLocale !== currentLocale;

  function changeLocale(value: string) {
    const nextLocale = locales.find((candidate) => candidate === value);
    if (
      !nextLocale ||
      nextLocale === currentLocale ||
      pending ||
      inFlight.current
    ) {
      return;
    }

    // Lock synchronously, before the transition can render its pending state.
    inFlight.current = true;
    setOpen(false);
    setFailedLocale(null);
    startTransition(async () => {
      try {
        await setUserLocale(nextLocale);
      } catch {
        setFailedLocale(nextLocale);
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <div className={styles.root} data-language-switcher="">
      <DropdownMenu.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen || (!pending && !inFlight.current)) setOpen(nextOpen);
        }}
      >
        <DropdownMenu.Trigger asChild>
          <button
            ref={triggerRef}
            type="button"
            className={`${styles.trigger}${compact ? ` ${styles.compact}` : ""}`}
            aria-label={`${label}: ${languageNames[currentLocale]}`}
            aria-disabled={pending}
            aria-busy={pending}
            aria-describedby={failed ? errorId : undefined}
          >
            <span className={styles.icon} aria-hidden="true">
              {pending ? (
                <LoaderCircle size={17} className={styles.spinner} />
              ) : (
                <LanguageFlag locale={currentLocale} className={styles.flag} />
              )}
            </span>
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className={styles.menu}
            align="end"
            sideOffset={10}
            collisionPadding={16}
            aria-label={label}
            data-language-menu=""
            loop
          >
            <DropdownMenu.RadioGroup
              value={currentLocale}
              onValueChange={changeLocale}
            >
              {locales.map((value) => (
                <DropdownMenu.RadioItem
                  key={value}
                  value={value}
                  className={styles.option}
                  disabled={pending}
                  textValue={languageNames[value]}
                  data-locale={value}
                >
                  <span className={styles.optionLabel}>
                    <span lang={value}>{languageNames[value]}</span>
                    <LanguageFlag locale={value} className={styles.flag} />
                  </span>
                  <DropdownMenu.ItemIndicator className={styles.indicator}>
                    <Check size={16} aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <span role="status" className={styles.srOnly}>
        {pending ? (de ? "Sprache wird geändert …" : "Changing language…") : ""}
      </span>
      {failed ? (
        <div className={styles.feedback} role="alert">
          <p id={errorId}>
            {de
              ? "Sprache konnte nicht geändert werden."
              : "Couldn't change language."}
          </p>
          <button
            type="button"
            className={styles.retry}
            onClick={() => {
              if (failedLocale) {
                triggerRef.current?.focus();
                changeLocale(failedLocale);
              }
            }}
            disabled={pending}
          >
            <RotateCcw size={14} aria-hidden="true" />
            {de ? "Erneut versuchen" : "Try again"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
