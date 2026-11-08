import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { EditUserForm } from "@/components/forms/edit-user-form";
import { requireManager } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { reactivateUser } from "@/app/(admin)/dashboard-admin/users/actions";

export default async function EditUserPage({
  params,
}: PageProps<"/dashboard-admin/users/edit/[id]">) {
  const manager = await requireManager();
  const [{ id }, locale] = await Promise.all([params, getLocale()]);
  const de = locale === "de";
  const scope = { id, pharmacyId: manager.pharmacyId };
  const [user, configuredPinCount] = await Promise.all([
    prisma.user.findFirst({
      where: scope,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        canClock: true,
        weeklyTargetMinutes: true,
        createdAt: true,
      },
    }),
    prisma.user.count({
      where: {
        ...scope,
        OR: [{ pinHash: { not: null } }, { employeeCode: { not: null } }],
      },
    }),
  ]);
  if (!user) notFound();
  const pinConfigured = configuredPinCount > 0;

  return (
    <main className="page-shell">
      <Link href="/dashboard-admin/team" className="button button-ghost w-fit">
        <ArrowLeft size={16} aria-hidden="true" />
        {de ? "Zurück zum Team" : "Back to team"}
      </Link>
      <div className="page-heading">
        <div>
          <h1>{user.name}</h1>
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(240px,0.8fr)]">
        <section className="panel" aria-labelledby="edit-account-title">
          <div className="panel-header">
            <div>
              <h2 id="edit-account-title">
                {de ? "Zugang & Arbeitszeit" : "Access & working time"}
              </h2>
            </div>
          </div>
          <div className="panel-body">
            <EditUserForm
              user={{
                id: user.id,
                name: user.name,
                username: user.username,
                role: user.role,
                canClock: user.canClock,
                weeklyTargetHours: user.weeklyTargetMinutes / 60,
                pinConfigured,
              }}
            />
          </div>
        </section>
        <aside className="panel" aria-labelledby="account-summary-title">
          <div className="panel-header">
            <h2 id="account-summary-title">
              {de ? "Kontostatus" : "Account status"}
            </h2>
          </div>
          <div className="panel-body stack">
            <span
              className={
                user.active ? "badge badge-success w-fit" : "badge w-fit"
              }
            >
              {user.active
                ? de
                  ? "Aktives Konto"
                  : "Active account"
                : de
                  ? "Deaktiviertes Konto"
                  : "Inactive account"}
            </span>
            {!user.active ? (
              <form action={reactivateUser}>
                <input type="hidden" name="id" value={user.id} />
                <button className="button" type="submit">
                  {de ? "Konto wieder aktivieren" : "Reactivate account"}
                </button>
              </form>
            ) : null}
            <dl className="grid gap-5 text-sm">
              <div>
                <dt className="muted">{de ? "Benutzername" : "Username"}</dt>
                <dd className="mt-1 break-words font-semibold">
                  @{user.username}
                </dd>
              </div>
              <div>
                <dt className="muted">
                  {de ? "Zugriffsrechte" : "Access role"}
                </dt>
                <dd className="mt-1 font-semibold">
                  {user.role === "ADMIN"
                    ? de
                      ? "Verwaltung"
                      : "Manager"
                    : de
                      ? "Teammitglied"
                      : "Team member"}
                </dd>
              </div>
              <div>
                <dt className="muted">
                  {de ? "Terminal-PIN" : "Terminal PIN"}
                </dt>
                <dd className="mt-1 font-semibold">
                  {pinConfigured
                    ? de
                      ? "Eingerichtet"
                      : "Configured"
                    : de
                      ? "Noch nicht eingerichtet"
                      : "Not configured"}
                </dd>
              </div>
              <div>
                <dt className="muted">
                  {de ? "Konto angelegt am" : "Account created"}
                </dt>
                <dd className="mt-1 font-semibold">
                  {new Intl.DateTimeFormat(locale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    timeZone: "Europe/Berlin",
                  }).format(user.createdAt)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </main>
  );
}
