import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireManager } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { actorContext, auditEvent } from "@/lib/audit";
import { RequestList } from "@/components/requests/request-list";
import {
  parseRequestFilters,
  RequestFilters,
  RequestPagination,
} from "@/components/requests/request-filters";
import type { RequestStatus } from "@/app/generated/prisma/client";

export default async function ManagerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const manager = await requireManager();
  const [locale, query] = await Promise.all([getLocale(), searchParams]);
  const de = locale === "de";
  const filters = parseRequestFilters(query, true);
  const scope = {
    pharmacyId: manager.pharmacyId,
    user: { pharmacyId: manager.pharmacyId },
  };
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
  await auditEvent(actorContext(manager), {
    action: "TEAM_REQUESTS_VIEWED",
    entityType: "EmployeeRequest",
    summary: "Team request list viewed",
    metadata: {
      page: filters.page,
      status: filters.status,
      count: Math.min(requests.length, 25),
    },
  });
  return (
    <main className="page-shell requests-page">
      <div className="page-heading">
        <div>
          <h1>{de ? "Anfragen" : "Requests"}</h1>
        </div>
        <Link
          href="/dashboard-employee/requests"
          className="button button-secondary"
        >
          {de ? "Eigene Anfrage einreichen" : "Submit my own request"}
        </Link>
      </div>
      <div className="row justify-between gap-3 flex-wrap">
        <h2>{de ? "Posteingang & Verlauf" : "Inbox & history"}</h2>
        <span className="status-badge status-pending">
          {pending} {de ? "offen" : "pending"}
        </span>
      </div>
      <RequestFilters de={de} status={filters.status} type={filters.type} />
      <RequestList
        requests={requests.slice(0, 25)}
        de={de}
        viewerId={manager.id}
        manager
      />
      <RequestPagination
        base="/dashboard-admin/requests"
        page={filters.page}
        more={requests.length > 25}
        status={filters.status}
        type={filters.type}
        de={de}
      />
    </main>
  );
}
