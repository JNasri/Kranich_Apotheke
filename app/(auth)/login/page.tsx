"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { promiseToast } from "../../../components/toasts/promiseToast";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const loginAction = new Promise(async (resolve, reject) => {
      try {
        const result = await signIn("credentials", {
          username,
          password,
          redirect: false,
        });

        if (result?.error) {
          reject(new Error("Invalid credentials"));
        } else {
          const sessionResponse = await fetch("/api/auth/session");
          const session = (await sessionResponse.json()) as {
            user?: { role?: string };
          };
          const dashboardHref =
            session.user?.role === "ADMIN"
              ? "/dashboard-admin?login=success"
              : "/dashboard-employee?login=success";

          window.location.replace(dashboardHref);
          resolve(result);
        }
      } catch (err) {
        reject(err);
      }
    });

    try {
      await promiseToast({
        promise: loginAction,
        pending: "Verifying your credentials...",
        error: "Login failed. Please check your username and password.",
      });
    } catch (err) {
      console.error("Login error captured:", err);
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
          &larr; back to clock
        </Link>

        <div className="rounded-xl border border-zinc-300 bg-white p-6 shadow-sm sm:p-7">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold text-zinc-900">
              Pharmacy Tracker
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Sign in to your account
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 ml-0.5 block text-xs font-medium uppercase text-zinc-500">
                Username
              </label>
              <input
                type="text"
                required
                disabled={loading}
                className="block w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 placeholder-zinc-400 outline-none transition-colors focus:border-emerald-700 focus:ring-3 focus:ring-emerald-700/15 disabled:opacity-50"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 ml-0.5 block text-xs font-medium uppercase text-zinc-500">
                Password
              </label>
              <input
                type="password"
                required
                disabled={loading}
                className="block w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 placeholder-zinc-400 outline-none transition-colors focus:border-emerald-700 focus:ring-3 focus:ring-emerald-700/15 disabled:opacity-50"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-emerald-700 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-emerald-700/25 disabled:opacity-50"
            >
              {loading ? "Authenticating..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
