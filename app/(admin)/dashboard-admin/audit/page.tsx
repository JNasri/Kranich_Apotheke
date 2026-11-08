import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getDateRangeInAppTimeZone } from "@/lib/app-time";
import { auditActionLabel, auditEntityLabel } from "@/lib/audit-display";

const groups = [
  "CLOCK_",
  "ATTENDANCE_",
  "USER_",
  "AUTH_",
  "REQUEST_",
  "DEVICE_",
  "PHARMACY_",
  "REPORT_",
  "AUDIT_",
  "PAGE_",
  "OWN_",
  "TEAM_",
  "READ",
];
export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    group?: string;
    page?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const manager = await requireManager();
  const [params, locale] = await Promise.all([searchParams, getLocale()]);
  const de = locale === "de";
  const q = typeof params.q === "string" ? params.q.slice(0, 100).trim() : "";
  const group = groups.includes(params.group || "") ? params.group! : "";
  const page = Math.max(
    1,
    Math.min(100000, Math.floor(Number(params.page) || 1)),
  );
  const range =
    params.from && params.to
      ? getDateRangeInAppTimeZone(params.from, params.to)
      : null;
  await auditEvent(actorContext(manager), {
    action: "AUDIT_VIEWED",
    entityType: "AuditLog",
    summary: "Audit-Protokoll eingesehen / Audit history viewed",
  });
  const where: Prisma.AuditLogWhereInput = {
    pharmacyId: manager.pharmacyId,
    ...(group ? { action: { startsWith: group } } : {}),
    ...(range
      ? { occurredAt: { gte: range.startDate, lt: range.endDate } }
      : {}),
    ...(q
      ? {
          OR: [
            { actorName: { contains: q, mode: "insensitive" } },
            { action: { contains: q, mode: "insensitive" } },
            { entityId: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: 51,
    skip: (page - 1) * 50,
  });
  const hasNext = rows.length > 50;
  const url = (target: number) => {
    const p = new URLSearchParams({ page: String(target) });
    if (q) p.set("q", q);
    if (group) p.set("group", group);
    if (range) {
      p.set("from", params.from!);
      p.set("to", params.to!);
    }
    return `/dashboard-admin/audit?${p}`;
  };
  return (
    <main className="page-shell">
      <header className="page-heading">
        <div>
          <h1>{de ? "Aktivitätsprotokoll" : "Activity log"}</h1>
        </div>
      </header>
      <p className="mb-6 text-stone-600">
        {de
          ? "Zeitstempel: Europe/Berlin. Die Historie beginnt mit der Aktivierung dieser Version."
          : "Timestamps: Europe/Berlin. History starts when this version is activated."}
      </p>
      <form className="panel mb-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <label className="field">
          {de ? "Suchen" : "Search"}
          <input
            className="input"
            name="q"
            defaultValue={q}
            maxLength={100}
            placeholder={
              de
                ? "Person, Aktion oder Datensatz-ID"
                : "Person, action or record ID"
            }
          />
        </label>
        <label className="field">
          {de ? "Bereich" : "Category"}
          <select className="input" name="group" defaultValue={group}>
            <option value="">{de ? "Alle Aktivitäten" : "All activity"}</option>
            {groups.map((value) => (
              <option key={value} value={value}>
                {value.replace(/_$/, "")}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {de ? "Von" : "From"}
          <input
            className="input"
            type="date"
            name="from"
            defaultValue={range ? params.from : ""}
          />
        </label>
        <label className="field">
          {de ? "Bis" : "To"}
          <input
            className="input"
            type="date"
            name="to"
            defaultValue={range ? params.to : ""}
          />
        </label>
        <div className="grid self-end gap-2">
          <button className="btn button">{de ? "Filtern" : "Filter"}</button>
          <a
            className="text-link"
            href={`/api/audit/csv?${new URLSearchParams({ q, group, ...(range ? { from: params.from!, to: params.to! } : {}) })}`}
          >
            {de ? "CSV exportieren" : "Export CSV"}
          </a>
        </div>
      </form>
      <section className="panel overflow-hidden">
        <div className="border-b border-stone-200 p-5">
          <h2 className="font-semibold">{de ? "Ereignisse" : "Events"}</h2>
        </div>
        {rows.length ? (
          <div className="divide-y divide-stone-200">
            {rows.slice(0, 50).map((row) => (
              <article key={row.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-stone-950">
                      {row.actorName}
                    </p>
                    <p className="mt-1 text-sm text-stone-600">{row.summary}</p>
                  </div>
                  <time
                    dateTime={row.occurredAt.toISOString()}
                    className="text-sm tabular-nums text-stone-500"
                  >
                    {row.occurredAt.toLocaleString(locale, {
                      timeZone: "Europe/Berlin",
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hourCycle: "h23",
                    })}
                  </time>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-md bg-stone-100 px-2 py-1 text-stone-900">
                    {auditActionLabel(row.action, de)}
                  </span>
                  <span className="rounded-md bg-stone-100 px-2 py-1 text-stone-600">
                    {auditEntityLabel(row.entityType, de)}
                  </span>
                </div>
                {row.reason ? (
                  <p className="mt-3 border-l-2 border-stone-400 pl-3 text-sm text-stone-700">
                    <strong>{de ? "Begründung: " : "Reason: "}</strong>
                    {row.reason}
                  </p>
                ) : null}
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-stone-500">
                    {de ? "Details & Änderungen" : "Details & changes"}
                  </summary>
                  <p className="mt-3 break-all font-mono text-sm text-stone-500">
                    {de ? "Aktion" : "Action"}: {row.action} · ID: {row.id}
                    {row.entityId
                      ? ` · ${de ? "Datensatz" : "Record"}: ${row.entityId}`
                      : ""}{" "}
                    · UTC: {row.occurredAt.toISOString()}
                  </p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {[
                      [de ? "Vorher" : "Before", row.before],
                      [de ? "Nachher" : "After", row.after],
                    ].map(([label, value]) => (
                      <div
                        key={String(label)}
                        className="min-w-0 rounded-lg bg-stone-50 p-4"
                      >
                        <p className="mb-2 font-semibold text-stone-600">
                          {String(label)}
                        </p>
                        <pre className="overflow-x-auto whitespace-pre-wrap break-all text-sm">
                          {value ? JSON.stringify(value, null, 2) : "—"}
                        </pre>
                      </div>
                    ))}
                  </div>
                  {row.metadata ? (
                    <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-stone-50 p-4 text-sm">
                      {JSON.stringify(row.metadata, null, 2)}
                    </pre>
                  ) : null}
                </details>
              </article>
            ))}
          </div>
        ) : (
          <p className="p-8 text-stone-500">
            {de ? "Keine passenden Ereignisse." : "No matching events."}
          </p>
        )}
      </section>
      <nav
        aria-label={de ? "Protokollseiten" : "Audit pages"}
        className="mt-5 flex items-center justify-between gap-3"
      >
        {page > 1 ? (
          <Link className="btn button" href={url(page - 1)}>
            {de ? "Zurück" : "Previous"}
          </Link>
        ) : (
          <span />
        )}
        <span className="text-sm text-stone-500">
          {de ? "Seite" : "Page"} {page}
        </span>
        {hasNext ? (
          <Link className="btn button" href={url(page + 1)}>
            {de ? "Weiter" : "Next"}
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  );
}
