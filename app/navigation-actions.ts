"use server";
import { getViewer } from "@/lib/access";
import { auditEvent, actorContext } from "@/lib/audit";
import { consumePersistentRateLimit } from "@/lib/rate-limit";
export async function recordNavigation(path: string) {
  if (
    typeof path !== "string" ||
    path.length > 200 ||
    !/^\/dashboard(?:-admin|-employee)?(?:\/[a-zA-Z0-9_-]+)*$/.test(path)
  )
    return;
  const user = await getViewer();
  if (!user || (path.startsWith("/dashboard-admin") && user.role !== "ADMIN"))
    return;
  const limit = await consumePersistentRateLimit(`navigation:${user.id}`, {
    maxRequests: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) return;
  await auditEvent(actorContext(user), {
    action: "PAGE_VIEWED",
    entityType: "Navigation",
    summary: `Seite geöffnet / Page opened: ${path}`,
  });
}
