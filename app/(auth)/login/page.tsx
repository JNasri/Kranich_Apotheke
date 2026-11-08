import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getViewer } from "@/lib/access";
import { getPharmacy } from "@/lib/pharmacy";
import { Brand } from "@/components/layout/brand";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { LoginPanel } from "@/components/ui/login-panel";

export default async function LoginPage() {
  const [viewer, pharmacy, locale] = await Promise.all([
    getViewer(),
    getPharmacy(),
    getLocale(),
  ]);
  if (viewer)
    redirect(
      viewer.role === "ADMIN" ? "/dashboard-admin" : "/dashboard-employee",
    );
  const de = locale === "de";
  return (
    <main className="login-page">
      <div className="login-topbar">
        <Brand name={pharmacy.name} logoUrl={pharmacy.logoUrl} />
        <LanguageSwitcher label={de ? "Sprache wechseln" : "Change language"} />
      </div>
      <section className="login-card" aria-labelledby="login-title">
        <h1 id="login-title">{de ? "Anmelden" : "Sign in"}</h1>
        <LoginPanel />
      </section>
    </main>
  );
}
