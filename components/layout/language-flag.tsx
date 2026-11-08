import type { AppLocale } from "@/i18n/locales";

/** Decorative language markers retain the colours of their national flags. */
export function LanguageFlag({
  locale,
  className,
}: {
  locale: AppLocale;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 60 40"
      className={className}
      aria-hidden="true"
      focusable="false"
      data-language-flag={locale}
    >
      {locale === "de" ? (
        <>
          <path fill="#151515" d="M0 0h60v14H0z" />
          <path fill="#d00" d="M0 13h60v14H0z" />
          <path fill="#ffce00" d="M0 26h60v14H0z" />
        </>
      ) : (
        <>
          <path fill="#012169" d="M0 0h60v40H0z" />
          <path d="m0 0 60 40m0-40L0 40" stroke="#fff" strokeWidth="9" />
          <path d="m0 0 60 40m0-40L0 40" stroke="#c8102e" strokeWidth="3" />
          <path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" />
          <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="7" />
        </>
      )}
    </svg>
  );
}
