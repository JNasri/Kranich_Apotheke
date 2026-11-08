"use client";
import Link from "next/link";
import { useActionState } from "react";
import { useLocale } from "next-intl";
import { changePassword, type AccountState } from "@/app/account/actions";
export function AccountSecurity() {
  const de = useLocale() === "de";
  const [state, action, pending] = useActionState(changePassword, {
    status: "idle",
    message: "",
  } as AccountState);
  const done = state.status === "success";
  return (
    <section className="panel max-w-2xl">
      <div className="panel-header">
        <h2>{de ? "Passwort ändern" : "Change password"}</h2>
      </div>
      <form action={action} className="panel-body stack" aria-busy={pending}>
        <label className="field">
          {de ? "Aktuelles Passwort" : "Current password"}
          <input
            className="input"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={256}
            required
            disabled={pending || done}
          />
        </label>
        <label className="field">
          {de
            ? "Neues Passwort (12–256 Zeichen)"
            : "New password (12–256 characters)"}
          <input
            className="input"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={256}
            required
            disabled={pending || done}
          />
        </label>
        <label className="field">
          {de ? "Passwort wiederholen" : "Repeat password"}
          <input
            className="input"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={256}
            required
            disabled={pending || done}
          />
        </label>
        {state.message ? (
          <p
            className={state.status === "error" ? "form-error" : "notice"}
            role={state.status === "error" ? "alert" : "status"}
          >
            {state.message.split(" / ")[de ? 0 : 1] || state.message}
          </p>
        ) : null}
        <div className="row flex-wrap">
          <button className="button" disabled={pending || done}>
            {pending
              ? de
                ? "Wird gespeichert…"
                : "Saving…"
              : de
                ? "Passwort speichern"
                : "Save password"}
          </button>
          {done ? (
            <Link href="/login" className="button button-secondary">
              {de ? "Erneut anmelden" : "Sign in again"}
            </Link>
          ) : null}
        </div>
      </form>
    </section>
  );
}
