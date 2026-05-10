"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Save } from "lucide-react";
import {
  updateUser,
  type UpdateUserState,
} from "@/app/(admin)/dashboard-admin/users/edit/[id]/actions";
import type { Role } from "@/app/generated/prisma/enums";

type EditableUser = {
  id: string;
  name: string;
  username: string;
  role: Role;
  employeeCode: string | null;
};

const initialState: UpdateUserState = {
  status: "idle",
  message: "",
};

export function EditUserForm({ user }: { user: EditableUser }) {
  const t = useTranslations("UserForm");
  const [state, formAction, pending] = useActionState(updateUser, initialState);

  return (
    <form action={formAction} className="grid gap-5">
      <input type="hidden" name="id" value={user.id} />

      <div className="grid gap-2">
        <label htmlFor="name" className="text-sm font-semibold text-zinc-800">
          {t("displayName")}
        </label>
        <input
          id="name"
          name="name"
          required
          minLength={2}
          autoComplete="name"
          defaultValue={user.name}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
        />
      </div>

      <div className="grid gap-2">
        <label
          htmlFor="username"
          className="text-sm font-semibold text-zinc-800"
        >
          {t("username")}
        </label>
        <input
          id="username"
          name="username"
          required
          minLength={3}
          autoComplete="username"
          defaultValue={user.username}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
        />
      </div>

      <div className="grid gap-2">
        <label
          htmlFor="password"
          className="text-sm font-semibold text-zinc-800"
        >
          {t("newPassword")}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete="new-password"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder={t("keepPasswordBlank")}
        />
      </div>

      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold text-zinc-800">
          {t("role")}
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="relative rounded-lg border border-zinc-200 bg-white p-4 transition has-checked:border-emerald-700 has-checked:bg-emerald-50">
            <input
              type="radio"
              name="role"
              value="EMPLOYEE"
              defaultChecked={user.role === "EMPLOYEE"}
              className="peer sr-only"
            />
            <span className="block text-sm font-semibold text-zinc-950">
              {t("employee")}
            </span>
            <span className="mt-1 block text-sm text-zinc-600">
              {t("employeeDescription")}
            </span>
          </label>

          <label className="relative rounded-lg border border-zinc-200 bg-white p-4 transition has-checked:border-emerald-700 has-checked:bg-emerald-50">
            <input
              type="radio"
              name="role"
              value="ADMIN"
              defaultChecked={user.role === "ADMIN"}
              className="peer sr-only"
            />
            <span className="block text-sm font-semibold text-zinc-950">
              {t("admin")}
            </span>
            <span className="mt-1 block text-sm text-zinc-600">
              {t("adminDescription")}
            </span>
          </label>
        </div>
      </fieldset>

      <div className="grid gap-2">
        <label
          htmlFor="employeeCode"
          className="text-sm font-semibold text-zinc-800"
        >
          {t("clockCode")}
        </label>
        <input
          id="employeeCode"
          name="employeeCode"
          inputMode="numeric"
          pattern="[0-9]{3}"
          maxLength={3}
          defaultValue={user.employeeCode ?? ""}
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder="123"
        />
        <p className="text-sm text-zinc-500">
          {t("clockCodeEditHint")}
        </p>
      </div>

      {state.message ? (
        <p
          aria-live="polite"
          className={
            state.status === "success"
              ? "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
              : "rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          }
        >
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 disabled:pointer-events-none disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="size-4" aria-hidden="true" />
        )}
        {pending ? t("savingChanges") : t("saveChanges")}
      </button>
    </form>
  );
}
