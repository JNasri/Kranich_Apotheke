import Link from "next/link";
import { getLocale } from "next-intl/server";
import { Pencil, Plus } from "lucide-react";
import { EditClockRecordsModal } from "@/components/admin/edit-clock-records-modal";
import { DeleteUserButton } from "@/components/buttons/delete-user-button";
import { requireManager } from "@/lib/access";
import { auditEvent, actorContext } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { formatDateInputValueInAppTimeZone } from "@/lib/app-time";

export default async function TeamPage() {
  const viewer = await requireManager();
  const [locale, users] = await Promise.all([
    getLocale(),
    prisma.user.findMany({
      where: { pharmacyId: viewer.pharmacyId },
      orderBy: [{ active: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        active: true,
        canClock: true,
        weeklyTargetMinutes: true,
      },
    }),
  ]);
  const de = locale === "de";
  await auditEvent(actorContext(viewer), {
    action: "TEAM_VIEWED",
    entityType: "User",
    summary: "Teamverwaltung eingesehen / Team viewed",
  });
  const today = formatDateInputValueInAppTimeZone(new Date());
  return (
    <main className="page-shell team-page">
      <div className="page-heading">
        <h1>Team</h1>
        <div className="row flex-wrap">
          <EditClockRecordsModal
            employees={users.map(({ id, name, username }) => ({
              id,
              name,
              username,
            }))}
            today={today}
          />
          <Link href="/dashboard-admin/users/new" className="button">
            <Plus size={17} aria-hidden="true" />
            {de ? "Teammitglied hinzufügen" : "Add team member"}
          </Link>
        </div>
      </div>
      <section className="panel" id="team">
        <div className="panel-header">
          <div>
            <h2>{de ? "Teammitglieder" : "Team members"}</h2>
          </div>
          <span className="badge">
            {users.length} {de ? "Konten" : "accounts"}
          </span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{de ? "Name" : "Name"}</th>
                <th>{de ? "Zugriff" : "Access"}</th>
                <th>{de ? "Wochenziel" : "Weekly target"}</th>
                <th>{de ? "Zeiterfassung" : "Time tracking"}</th>
                <th>{de ? "Status" : "Status"}</th>
                <th>
                  <span className="sr-only">{de ? "Aktionen" : "Actions"}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr
                  key={user.id}
                  className={!user.active ? "row-inactive" : undefined}
                >
                  <td>
                    <div className="person-cell">
                      <span className="avatar avatar-light">
                        {user.name.charAt(0)}
                      </span>
                      <span>
                        <strong>{user.name}</strong>
                        <small>
                          @{user.username}
                          {user.id === viewer.id
                            ? de
                              ? " · Sie"
                              : " · You"
                            : ""}
                        </small>
                      </span>
                    </div>
                  </td>
                  <td>
                    {user.role === "ADMIN"
                      ? de
                        ? "Verwaltung"
                        : "Manager"
                      : de
                        ? "Teammitglied"
                        : "Team member"}
                  </td>
                  <td className="tabular-nums">
                    {hours(user.weeklyTargetMinutes, locale)} h
                  </td>
                  <td>
                    {user.canClock
                      ? de
                        ? "Freigegeben"
                        : "Enabled"
                      : de
                        ? "Deaktiviert"
                        : "Disabled"}
                  </td>
                  <td>
                    <span
                      className={user.active ? "badge badge-success" : "badge"}
                    >
                      {user.active
                        ? de
                          ? "Aktiv"
                          : "Active"
                        : de
                          ? "Inaktiv"
                          : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className="row justify-end">
                      <Link
                        className="button button-ghost button-icon"
                        href={`/dashboard-admin/users/edit/${user.id}`}
                        aria-label={
                          de ? `${user.name} bearbeiten` : `Edit ${user.name}`
                        }
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </Link>
                      {user.id !== viewer.id && user.active ? (
                        <DeleteUserButton
                          userId={user.id}
                          userName={user.name}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!users.length ? (
            <div className="empty-state">
              <h3>
                {de ? "Noch keine Teammitglieder" : "No team members yet"}
              </h3>
              <p>
                {de
                  ? "Fügen Sie das erste Teammitglied hinzu."
                  : "Add your first team member."}
              </p>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
function hours(minutes: number, locale: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
    Math.max(0, minutes) / 60,
  );
}
