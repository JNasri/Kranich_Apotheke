import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { actorContext, auditEvent } from "@/lib/audit";
import {
  addDaysToDateInputValue,
  formatDateInputValueInAppTimeZone,
} from "@/lib/app-time";
import { CreateRequestForm } from "@/components/requests/request-forms";
import { RequestList } from "@/components/requests/request-list";
import {
  parseRequestFilters,
  RequestFilters,
  RequestPagination,
} from "@/components/requests/request-filters";
import type { RequestStatus } from "@/app/generated/prisma/client";

export default async function EmployeeRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const [locale, query] = await Promise.all([getLocale(), searchParams]);
  const de = locale === "de";
  const filters = parseRequestFilters(query, false);
  const scope = { pharmacyId: user.pharmacyId, userId: user.id };
  const [requests, pending] = await Promise.all([
    prisma.employeeRequest.findMany({
      where: {
        ...scope,
        ...(filters.type ? { type: filters.type } : {}),
        ...(filters.status === "history"
          ? { status: { not: "PENDING" } }
          : filters.status === "all"
            ? {}
            : { status: filters.status as RequestStatus }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (filters.page - 1) * 25,
      take: 26,
      select: {
        id: true,
        userId: true,
        type: true,
        status: true,
        startDate: true,
        endDate: true,
        message: true,
        reviewNote: true,
        reviewedAt: true,
        createdAt: true,
        user: { select: { name: true } },
        reviewedBy: { select: { name: true } },
      },
    }),
    prisma.employeeRequest.count({ where: { ...scope, status: "PENDING" } }),
  ]);
  await auditEvent(actorContext(user), {
    action: "OWN_REQUESTS_VIEWED",
    entityType: "EmployeeRequest",
    summary: "Own request list viewed",
    metadata: {
      page: filters.page,
      status: filters.status,
      count: Math.min(requests.length, 25),
    },
  });
  const today = formatDateInputValueInAppTimeZone(new Date());
  return (
    <main className="page-shell requests-page">
      <div className="page-heading">
        <div>
          <h1>{de ? "Meine Anfragen" : "My requests"}</h1>
        </div>
        <span className="status-badge status-pending">
          {pending} {de ? "offen" : "pending"}
        </span>
      </div>
      <div className="request-layout grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start">
        <section className="panel">
          <div className="panel-heading">
            <h2>{de ? "Neue Anfrage" : "New request"}</h2>
          </div>
          <p className="muted">
            {de
              ? "Anfragen ändern keine Zeitbuchungen und schreiben keine Arbeitszeit gut."
              : "Requests do not change time records or credit working time."}
          </p>
          <CreateRequestForm
            de={de}
            today={today}
            min={addDaysToDateInputValue(today, -732)}
            max={addDaysToDateInputValue(today, 732)}
          />
        </section>
        <section className="stack">
          <h2>{de ? "Verlauf" : "History"}</h2>
          <RequestFilters de={de} status={filters.status} type={filters.type} />
          <RequestList
            requests={requests.slice(0, 25)}
            de={de}
            viewerId={user.id}
          />
          <RequestPagination
            base="/dashboard-employee/requests"
            page={filters.page}
            more={requests.length > 25}
            status={filters.status}
            type={filters.type}
            de={de}
          />
        </section>
      </div>
    </main>
  );
}
