import { getLocale } from "next-intl/server";
import { getViewer } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";
import { loadReport } from "@/app/(admin)/dashboard-admin/reports/data";
import { parseReportFilters, reportCsv, ReportInputError } from "@/lib/reports";

export const runtime = "nodejs";
const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  Vary: "Cookie",
};

export async function GET(request: Request) {
  const viewer = await getViewer();
  const de = (await getLocale()) === "de";
  if (!viewer)
    return Response.json(
      { error: de ? "Bitte melden Sie sich an." : "Please sign in." },
      { status: 401, headers: privateHeaders },
    );
  if (viewer.role !== "ADMIN")
    return Response.json(
      { error: de ? "Nur für die Verwaltung." : "Manager access required." },
      { status: 403, headers: privateHeaders },
    );
  const now = new Date();
  try {
    const params = new URL(request.url).searchParams;
    const filters = parseReportFilters(Object.fromEntries(params), now);
    const report = await loadReport(filters, now);
    // Fail closed: an export is only returned after its durable audit event succeeds.
    await auditEvent(actorContext(viewer), {
      action: "REPORT_EXPORTED",
      entityType: "TimeEntry",
      summary: "Working time CSV exported",
      metadata: {
        format: "csv",
        from: filters.from,
        to: filters.to,
        grouping: filters.group,
        status: filters.status,
        employeeId: filters.userId || null,
        rowCount: report.rows.length,
        employeeCount: report.employees.length,
        openEntries: report.openEntries,
        invalidEntries: report.invalidEntries,
      },
    });
    return new Response(reportCsv(report, filters, de ? "de" : "en", now), {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="arbeitszeiten-${filters.from}-${filters.to}.csv"`,
      },
    });
  } catch (error) {
    if (error instanceof ReportInputError)
      return Response.json(
        {
          error: de
            ? "Ungültige Auswahl oder zu viele Daten. Wählen Sie eine Person und höchstens 366 Tage."
            : "Invalid selection or too many records. Select one employee and at most 366 days.",
        },
        { status: 400, headers: privateHeaders },
      );
    return Response.json(
      {
        error: de
          ? "Der Export konnte nicht erstellt werden. Bitte versuchen Sie es erneut."
          : "The export could not be created. Please try again.",
      },
      { status: 503, headers: privateHeaders },
    );
  }
}
