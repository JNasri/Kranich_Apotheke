"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useLocale } from "next-intl";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useSignInTransition } from "@/components/auth/sign-in-transition";

export function LoginPanel() {
  const de = useLocale() === "de";
  const router = useRouter();
  const {
    pending,
    navigationFailed,
    begin,
    handoff,
    cancel,
    cancelAuthentication,
    isCurrent,
    loginReady,
  } = useSignInTransition();
  const inFlight = useRef<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loginReady();
    return () => {
      if (inFlight.current !== null) cancelAuthentication(inFlight.current);
    };
  }, [cancelAuthentication, loginReady]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      pending ||
      (inFlight.current !== null && isCurrent(inFlight.current))
    )
      return;
    const data = new FormData(event.currentTarget);
    const attempt = begin();
    if (attempt === null) return;
    inFlight.current = attempt;
    setError("");
    try {
      const result = await signIn("credentials", {
        username: data.get("username"),
        password: data.get("password"),
        redirect: false,
        redirectTo: "/dashboard?login=success",
      });
      if (!isCurrent(attempt)) return;
      if (!result?.ok || result.error) {
        setError(
          result?.code === "rate_limited"
            ? de
              ? "Zu viele Anmeldeversuche. Bitte versuchen Sie es in 60 Sekunden erneut."
              : "Too many attempts. Please try again in 60 seconds."
            : de
              ? "Anmeldung fehlgeschlagen. Bitte prüfen Sie Ihre Zugangsdaten."
              : "Sign-in failed. Please check your credentials.",
        );
        cancel(attempt);
        return;
      }
      handoff(attempt, () => router.replace("/dashboard?login=success"));
    } catch {
      if (!isCurrent(attempt)) return;
      setError(
        de
          ? "Die Anmeldung ist gerade nicht möglich. Bitte versuchen Sie es erneut."
          : "Sign-in is unavailable. Please try again.",
      );
      cancel(attempt);
    } finally {
      if (inFlight.current === attempt) inFlight.current = null;
    }
  }
  const visibleError =
    error ||
    (navigationFailed
      ? de
        ? "Die Startseite konnte nicht geöffnet werden. Bitte melden Sie sich erneut an."
        : "Unable to open your home page. Please sign in again."
      : "");
  return (
    <form onSubmit={submit} className="login-form stack" aria-busy={pending}>
      <label className="field" htmlFor="login-username">
        <span>{de ? "Benutzername" : "Username"}</span>
        <input
          id="login-username"
          name="username"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={pending}
          aria-describedby={visibleError ? "login-error" : undefined}
          aria-invalid={visibleError ? true : undefined}
        />
      </label>
      <label className="field" htmlFor="login-password">
        <span>{de ? "Passwort" : "Password"}</span>
        <input
          id="login-password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
          required
          disabled={pending}
          aria-describedby={visibleError ? "login-error" : undefined}
          aria-invalid={visibleError ? true : undefined}
        />
      </label>
      {visibleError ? (
        <p className="form-error" role="alert" id="login-error">
          {visibleError}
        </p>
      ) : null}
      <button className="button login-submit" disabled={pending} type="submit">
        {pending
          ? de
            ? "Anmeldung läuft…"
            : "Signing in…"
          : de
            ? "Anmelden"
            : "Sign in"}
        {pending ? (
          <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />
        ) : (
          <ArrowRight size={18} aria-hidden="true" />
        )}
      </button>
    </form>
  );
}
