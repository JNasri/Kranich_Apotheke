"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { signIn } from "next-auth/react";
import { toast } from "react-toastify";

export default function LoginPage() {
  const t = useTranslations("LoginPage");
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      toast.loading(t("verifying"), {
        toastId: "login",
        position: "top-center",
      });

      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
        redirectTo: "/dashboard?login=success",
      });

      if (!result?.ok || result.error) {
        toast.update("login", {
          render:
            result?.code === "rate_limited" ? t("rateLimited") : t("failed"),
          type: "error",
          isLoading: false,
          autoClose: 2000,
        });
        setLoading(false);
        return;
      }

      toast.dismiss("login");

      router.replace(result.url ?? "/dashboard?login=success");
      router.refresh();
    } catch (error) {
      console.error("Login error captured:", error);
      toast.update("login", {
        render: t("failed"),
        type: "error",
        isLoading: false,
        autoClose: 2000,
      });
      setLoading(false);
    }
  };

  return (
    <main className="relative flex flex-1 items-center justify-center px-4 py-6">
      {loading && <div className="fixed inset-0 z-50 cursor-wait bg-black/10" />}

      <div className="z-10 w-full max-w-md">
        <Link
          href="/"
          className="mb-3 inline-block text-sm font-semibold text-emerald-800 transition-colors hover:text-emerald-950"
        >
          {t("backToClock")}
        </Link>

        <div className="rounded-xl border border-zinc-300 bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold text-zinc-900">
              {t("title")}
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              {t("subtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 ml-0.5 block text-xs font-medium uppercase text-zinc-500">
                {t("username")}
              </label>
              <input
                type="text"
                required
                disabled={loading}
                className="block w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 placeholder-zinc-400 outline-none transition-colors focus:border-emerald-700 focus:ring-3 focus:ring-emerald-700/15 disabled:opacity-50"
                placeholder={t("username")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 ml-0.5 block text-xs font-medium uppercase text-zinc-500">
                {t("password")}
              </label>
              <input
                type="password"
                required
                disabled={loading}
                className="block w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 placeholder-zinc-400 outline-none transition-colors focus:border-emerald-700 focus:ring-3 focus:ring-emerald-700/15 disabled:opacity-50"
                placeholder={t("password")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-emerald-700 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 disabled:opacity-50"
            >
              {loading ? t("authenticating") : t("signIn")}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
