"use client";

import { useLocale } from "next-intl";
import { RefreshCw } from "lucide-react";
import { SignInTransitionReset } from "@/components/auth/sign-in-transition";

export default function ApplicationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const de = useLocale() === "de";
  return (
    <main className="page-shell min-h-[60dvh] justify-center">
      <SignInTransitionReset />
      <section className="panel mx-auto w-full max-w-lg p-8" role="alert">
        <h1 className="font-heading text-3xl">
          {de
            ? "Ansicht konnte nicht geladen werden"
            : "Unable to load this page"}
        </h1>
        <p className="muted mt-3 text-sm leading-7">
          {de
            ? "Diese Ansicht konnte gerade nicht geladen werden. Bitte versuchen Sie es erneut. Prüfen Sie bei einer Buchung zuerst, ob sie bereits erfasst wurde."
            : "This view could not be loaded. Please try again. Before repeating a booking, check whether it was already recorded."}
        </p>
        <button type="button" className="button mt-6" onClick={reset}>
          <RefreshCw size={16} aria-hidden="true" />
          {de ? "Erneut versuchen" : "Try again"}
        </button>
      </section>
    </main>
  );
}
