"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Loader2, UserPlus } from "lucide-react";
import {
  createUser,
  type CreateUserState,
} from "@/app/(admin)/dashboard-admin/users/new/actions";

const initialState: CreateUserState = { status: "idle", message: "" };

export function CreateUserForm() {
  const de = useLocale() === "de";
  const [state, formAction, pending] = useActionState(createUser, initialState);
  const [canClock, setCanClock] = useState(true);

  return (
    <form action={formAction} className="stack" aria-busy={pending}>
      <fieldset disabled={pending} className="stack min-w-0 border-0 p-0">
        <legend className="sr-only">
          {de ? "Neues Teammitglied" : "New team member"}
        </legend>
        <div className="form-grid">
          <label className="field" htmlFor="create-name">
            <span>{de ? "Vollständiger Name" : "Full name"}</span>
            <input
              className="input"
              id="create-name"
              name="name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
            />
          </label>
          <label className="field" htmlFor="create-username">
            <span>
              {de
                ? "Benutzername (3–80 Zeichen)"
                : "Username (3–80 characters)"}
            </span>
            <input
              className="input"
              id="create-username"
              name="username"
              required
              minLength={3}
              maxLength={80}
              pattern="[a-zA-Z0-9._\-]{3,80}"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="create-username-help"
            />
            <span className="field-help" id="create-username-help">
              {de
                ? "Buchstaben, Ziffern sowie . _ -"
                : "Letters, digits, and . _ -"}
            </span>
          </label>
        </div>
        <label className="field" htmlFor="create-password">
          <span>
            {de
              ? "Startpasswort (12–256 Zeichen)"
              : "Initial password (12–256 characters)"}
          </span>
          <input
            className="input"
            id="create-password"
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={256}
            autoComplete="new-password"
          />
        </label>
        <div className="form-grid">
          <label className="field" htmlFor="create-role">
            <span>{de ? "Zugriffsrechte" : "Access role"}</span>
            <select
              className="input"
              id="create-role"
              name="role"
              defaultValue="EMPLOYEE"
            >
              <option value="EMPLOYEE">
                {de ? "Teammitglied" : "Team member"}
              </option>
              <option value="ADMIN">{de ? "Verwaltung" : "Manager"}</option>
            </select>
          </label>
          <label className="field" htmlFor="create-weekly-hours">
            <span>
              {de ? "Vertragliche Wochenstunden" : "Contracted weekly hours"}
            </span>
            <input
              className="input"
              id="create-weekly-hours"
              name="weeklyTargetHours"
              type="number"
              required
              min={0}
              max={168}
              step="any"
              defaultValue={40}
              inputMode="decimal"
            />
          </label>
        </div>
        <div className="stack rounded-lg border border-border bg-white p-6">
          <label className="row items-start" htmlFor="create-can-clock">
            <input
              className="mt-1 size-5 shrink-0 accent-primary"
              id="create-can-clock"
              name="canClock"
              type="checkbox"
              checked={canClock}
              onChange={(event) => setCanClock(event.target.checked)}
            />
            <span>
              <strong>
                {de ? "Zeiterfassung freigeben" : "Enable time tracking"}
              </strong>
            </span>
          </label>
          <label className="field" htmlFor="create-pin">
            <span>
              {canClock
                ? de
                  ? "Terminal-PIN (4–6 Ziffern)"
                  : "Terminal PIN (4–6 digits)"
                : de
                  ? "Terminal-PIN (optional, 4–6 Ziffern)"
                  : "Terminal PIN (optional, 4–6 digits)"}
            </span>
            <input
              className="input"
              id="create-pin"
              name="employeeCode"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              minLength={4}
              maxLength={6}
              autoComplete="new-password"
              required={canClock}
            />
          </label>
        </div>
      </fieldset>
      <p
        role={state.status === "error" ? "alert" : "status"}
        aria-live="polite"
        aria-atomic="true"
        className={state.status === "error" ? "form-error" : "muted text-sm"}
      >
        {pending
          ? de
            ? "Teammitglied wird angelegt …"
            : "Creating team member …"
          : (state.message.split(" / ")[de ? 0 : 1] ?? state.message)}
      </p>
      <div className="form-actions">
        <button className="button" type="submit" disabled={pending}>
          {pending ? (
            <Loader2 size={17} className="animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus size={17} aria-hidden="true" />
          )}
          {de ? "Teammitglied anlegen" : "Create team member"}
        </button>
        <Link className="button button-ghost" href="/dashboard-admin/team">
          {de ? "Zurück zum Team" : "Back to team"}
        </Link>
      </div>
    </form>
  );
}
