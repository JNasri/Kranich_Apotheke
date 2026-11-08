"use server";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";
import { parseReportFilters } from "@/lib/reports";
import { loadReport } from "./data";
export async function recordPrintRequest(query: string) {
  const manager = await requireManager();
  if (typeof query !== "string" || query.length > 1000)
    throw new Error("Invalid report");
  const now = new Date(),
    filters = parseReportFilters(
      Object.fromEntries(new URLSearchParams(query)),
      now,
    );
  await loadReport(filters, now);
  await auditEvent(actorContext(manager), {
    action: "REPORT_PRINT_REQUESTED",
    entityType: "TimeEntry",
    summary: "Druck/PDF-Dialog angefordert / Print/PDF dialog requested",
    metadata: { from: filters.from, to: filters.to },
  });
}
