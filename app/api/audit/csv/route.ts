import { getViewer } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { actorContext, auditEvent } from "@/lib/audit";
import { csvCell } from "@/lib/reports";
import { getDateRangeInAppTimeZone } from "@/lib/app-time";
import { consumePersistentRateLimit } from "@/lib/rate-limit";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Vary: "Cookie",
};
export async function GET(request: Request) {
  const user = await getViewer();
  if (!user)
    return Response.json(
      { error: "Sign in required" },
      { status: 401, headers },
    );
  if (user.role !== "ADMIN")
    return Response.json(
      { error: "Manager access required" },
      { status: 403, headers },
    );
  const limit = await consumePersistentRateLimit(`audit-export:${user.id}`, {
    maxRequests: 8,
    windowMs: 60000,
  });
  if (!limit.allowed)
    return Response.json(
      { error: "Please wait one minute" },
      { status: 429, headers },
    );
  const params = new URL(request.url).searchParams,
    q = (params.get("q") || "").trim().slice(0, 100),
    group = (params.get("group") || "").slice(0, 40);
  const from = params.get("from"),
    to = params.get("to"),
    range = from && to ? getDateRangeInAppTimeZone(from, to) : null;
  if ((from || to) && !range)
    return Response.json({ error: "Invalid dates" }, { status: 400, headers });
  const logs = await prisma.auditLog.findMany({
    where: {
      pharmacyId: user.pharmacyId,
      ...(group ? { action: { startsWith: group } } : {}),
      ...(range
        ? { occurredAt: { gte: range.startDate, lt: range.endDate } }
        : {}),
      ...(q
        ? {
            OR: [
              { actorName: { contains: q, mode: "insensitive" as const } },
              { action: { contains: q, mode: "insensitive" as const } },
              { entityId: { contains: q, mode: "insensitive" as const } },
              { summary: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: 10001,
  });
  if (logs.length > 10000)
    return Response.json(
      { error: "More than 10,000 events. Narrow your filters." },
      { status: 413, headers },
    );
  await auditEvent(actorContext(user), {
    action: "AUDIT_EXPORTED",
    entityType: "AuditLog",
    summary:
      "Audit-Protokoll als CSV exportiert / Audit history exported as CSV",
    metadata: { count: logs.length },
  });
  const columns = [
    "ID",
    "UTC timestamp",
    "Actor",
    "Actor ID",
    "Action",
    "Entity",
    "Entity ID",
    "Summary",
    "Reason",
    "Before",
    "After",
    "Metadata",
  ];
  const rows = logs.map((log) => [
    log.id,
    log.occurredAt.toISOString(),
    log.actorName,
    log.actorId,
    log.action,
    log.entityType,
    log.entityId,
    log.summary,
    log.reason,
    JSON.stringify(log.before),
    JSON.stringify(log.after),
    JSON.stringify(log.metadata),
  ]);
  return new Response(
    "\uFEFF" +
      [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") +
      "\r\n",
    {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=apotheke-audit.csv",
      },
    },
  );
}
