"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Loader2, Save } from "lucide-react";
import {
  updateUser,
  type UpdateUserState,
} from "@/app/(admin)/dashboard-admin/users/edit/[id]/actions";

type EditableUser = {
  id: string;
  name: string;
  username: string;
  role: "ADMIN" | "EMPLOYEE";
  canClock: boolean;
  weeklyTargetHours: number;
  pinConfigured: boolean;
};

const initialState: UpdateUserState = { status: "idle", message: "" };

export function EditUserForm({ user }: { user: EditableUser }) {
  const de = useLocale() === "de";
  const [state, formAction, pending] = useActionState(updateUser, initialState);
  const [canClock, setCanClock] = useState(user.canClock);

  return (
    <form action={formAction} className="stack" aria-busy={pending}>
      <input type="hidden" name="id" value={user.id} />
      <fieldset disabled={pending} className="stack min-w-0 border-0 p-0">
        <legend className="sr-only">
          {de ? "Teammitglied bearbeiten" : "Edit team member"}
        </legend>
        <div className="form-grid">
          <label className="field" htmlFor="edit-name">
            <span>{de ? "Vollständiger Name" : "Full name"}</span>
            <input
              className="input"
              id="edit-name"
              name="name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              defaultValue={user.name}
            />
          </label>
          <label className="field" htmlFor="edit-username">
            <span>
              {de
                ? "Benutzername (3–80 Zeichen)"
                : "Username (3–80 characters)"}
            </span>
            <input
              className="input"
              id="edit-username"
              name="username"
              required
              minLength={3}
              maxLength={80}
              pattern="[a-zA-Z0-9._\-]{3,80}"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={user.username}
              aria-describedby="edit-username-help"
            />
            <span className="field-help" id="edit-username-help">
              {de
                ? "Buchstaben, Ziffern sowie . _ -"
                : "Letters, digits, and . _ -"}
            </span>
          </label>
        </div>
        <label className="field" htmlFor="edit-password">
          <span>
            {de
              ? "Neues Passwort (optional, 12–256 Zeichen)"
              : "New password (optional, 12–256 characters)"}
          </span>
          <input
            className="input"
            id="edit-password"
            name="password"
            type="password"
            minLength={12}
            maxLength={256}
            autoComplete="new-password"
            aria-describedby="edit-password-help"
          />
          <span className="field-help" id="edit-password-help">
            {de
              ? "Leer lassen, um das Passwort beizubehalten."
              : "Leave blank to keep the password."}
          </span>
        </label>
        <div className="form-grid">
          <label className="field" htmlFor="edit-role">
            <span>{de ? "Zugriffsrechte" : "Access role"}</span>
            <select
              className="input"
              id="edit-role"
              name="role"
              defaultValue={user.role}
            >
              <option value="EMPLOYEE">
                {de ? "Teammitglied" : "Team member"}
              </option>
              <option value="ADMIN">{de ? "Verwaltung" : "Manager"}</option>
            </select>
          </label>
          <label className="field" htmlFor="edit-weekly-hours">
            <span>
              {de ? "Vertragliche Wochenstunden" : "Contracted weekly hours"}
            </span>
            <input
              className="input"
              id="edit-weekly-hours"
              name="weeklyTargetHours"
              type="number"
              required
              min={0}
              max={168}
              step="any"
              defaultValue={user.weeklyTargetHours}
              inputMode="decimal"
            />
          </label>
        </div>
        <div className="stack rounded-lg border border-border bg-white p-6">
          <label className="row items-start" htmlFor="edit-can-clock">
            <input
              className="mt-1 size-5 shrink-0 accent-primary"
              id="edit-can-clock"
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
          <div className="row flex-wrap justify-between gap-2">
            <span className="text-sm">
              {de ? "Terminal-PIN" : "Terminal PIN"}
            </span>
            <span
              className={
                user.pinConfigured
                  ? "badge badge-success"
                  : "badge badge-warning"
              }
            >
              {user.pinConfigured
                ? de
                  ? "Eingerichtet"
                  : "Configured"
                : de
                  ? "Noch nicht eingerichtet"
                  : "Not configured"}
            </span>
          </div>
          <label className="field" htmlFor="edit-pin">
            <span>
              {canClock && !user.pinConfigured
                ? de
                  ? "Terminal-PIN (4–6 Ziffern)"
                  : "Terminal PIN (4–6 digits)"
                : de
                  ? "Neue Terminal-PIN (optional, 4–6 Ziffern)"
                  : "New terminal PIN (optional, 4–6 digits)"}
            </span>
            <input
              className="input"
              id="edit-pin"
              name="employeeCode"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4,6}"
              minLength={4}
              maxLength={6}
              autoComplete="new-password"
              required={canClock && !user.pinConfigured}
              aria-describedby={
                user.pinConfigured ? "edit-pin-help" : undefined
              }
            />
            {user.pinConfigured ? (
              <span className="field-help" id="edit-pin-help">
                {de
                  ? "Leer lassen, um die PIN beizubehalten."
                  : "Leave blank to keep the PIN."}
              </span>
            ) : null}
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
            ? "Änderungen werden gespeichert …"
            : "Saving changes …"
          : (state.message.split(" / ")[de ? 0 : 1] ?? state.message)}
      </p>
      <div className="form-actions">
        <button className="button" type="submit" disabled={pending}>
          {pending ? (
            <Loader2 size={17} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={17} aria-hidden="true" />
          )}
          {de ? "Änderungen speichern" : "Save changes"}
        </button>
        <Link className="button button-ghost" href="/dashboard-admin/team">
          {de ? "Zurück zum Team" : "Back to team"}
        </Link>
      </div>
    </form>
  );
}
