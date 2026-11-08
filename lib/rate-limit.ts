import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

type HeaderReader = { get(name: string): string | null };
type RateLimitOptions = { maxRequests: number; windowMs: number };
export function getClientIpFromHeaders(headers: HeaderReader) {
  if (process.env.TRUST_PROXY !== "1") return "installation";
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "unknown"
  ).slice(0, 100);
}
function keyHash(key: string) {
  return createHash("sha256").update(key).digest("hex");
}
/** PostgreSQL upsert makes throttling shared across processes and persistent across restarts. */
export async function consumePersistentRateLimit(
  key: string,
  options: RateLimitOptions,
) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + options.windowMs);
  const [bucket] = await prisma.$queryRaw<
    Array<{ count: number; resetAt: Date }>
  >`
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt") VALUES (${keyHash(key)}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE LEAST("RateLimitBucket"."count" + 1, 1000000) END,
      "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimitBucket"."resetAt" END
    RETURNING "count", "resetAt"`;
  return {
    allowed: bucket.count <= options.maxRequests,
    firstBlocked: bucket.count === options.maxRequests + 1,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((bucket.resetAt.getTime() - now.getTime()) / 1000),
    ),
  };
}
export async function resetPersistentRateLimit(key: string) {
  await prisma.rateLimitBucket.deleteMany({ where: { key: keyHash(key) } });
}
