import Link from "next/link";
import { getLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { CreateUserForm } from "@/components/forms/create-user-form";
import { requireManager } from "@/lib/access";

export default async function NewUserPage() {
  await requireManager();
  const de = (await getLocale()) === "de";

  return (
    <main className="page-shell">
      <Link href="/dashboard-admin/team" className="button button-ghost w-fit">
        <ArrowLeft size={16} aria-hidden="true" />
        {de ? "Zurück zum Team" : "Back to team"}
      </Link>
      <div className="page-heading">
        <div>
          <h1>{de ? "Teammitglied hinzufügen" : "Add team member"}</h1>
        </div>
      </div>
      <section className="panel">
        <div className="panel-body">
          <CreateUserForm />
        </div>
      </section>
    </main>
  );
}
