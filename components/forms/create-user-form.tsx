"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Save } from "lucide-react";
import {
  createUser,
  type CreateUserState,
} from "@/app/(admin)/dashboard-admin/users/new/actions";

const initialState: CreateUserState = {
  status: "idle",
  message: "",
};

export function CreateUserForm() {
  const t = useTranslations("UserForm");
  const [state, formAction, pending] = useActionState(createUser, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  return (
    <form ref={formRef} action={formAction} className="grid gap-5">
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
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder={t("displayNamePlaceholder")}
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
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder="nora"
        />
      </div>

      <div className="grid gap-2">
        <label
          htmlFor="password"
          className="text-sm font-semibold text-zinc-800"
        >
          {t("initialPassword")}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder={t("minimumCharacters")}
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
              defaultChecked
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
          className="h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-3 focus:ring-emerald-700/15"
          placeholder="123"
        />
        <p className="text-sm text-zinc-500">
          {t("clockCodeCreateHint")}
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
        {pending ? t("creatingUser") : t("createUser")}
      </button>
    </form>
  );
}
