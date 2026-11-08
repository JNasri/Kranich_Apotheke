"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { signOut } from "next-auth/react";
import { Loader2, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoutButtonProps = {
  className?: string;
  label?: string;
};

export function LogoutButton({ className, label }: LogoutButtonProps) {
  const de = useLocale() === "de";
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const inFlight = useRef(false);
  const busy = pending || signedOut;

  function logOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || signedOut) return;
    inFlight.current = true;
    setFailed(false);
    startTransition(async () => {
      try {
        await signOut({ redirectTo: "/login" });
        setSignedOut(true);
      } catch {
        setFailed(true);
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <form onSubmit={logOut} aria-busy={busy} className="row flex-wrap">
      <button
        type="submit"
        disabled={busy}
        className={cn("button button-secondary", className)}
      >
        {busy ? (
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        ) : (
          <LogOut size={16} aria-hidden="true" />
        )}
        {busy
          ? de
            ? "Wird abgemeldet …"
            : "Signing out …"
          : (label ?? (de ? "Abmelden" : "Sign out"))}
      </button>
      <span role="status" className="sr-only">
        {busy ? (de ? "Sie werden abgemeldet." : "Signing you out.") : ""}
      </span>
      {failed ? (
        <p role="alert" className="field-help">
          {de
            ? "Abmelden fehlgeschlagen. Bitte erneut versuchen."
            : "Sign out failed. Please try again."}
        </p>
      ) : null}
    </form>
  );
}
