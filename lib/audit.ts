import { randomUUID } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type AuditContext = {
  pharmacyId: string;
  actorId?: string | null;
  actorName: string;
  action?: string;
  reason?: string;
};

export type AuditEvent = {
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Prisma.InputJsonObject;
};

/** Context is LOCAL to this transaction; pooled connections cannot leak actors to another request. */
export async function withAudit<T>(
  context: AuditContext,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('apotheke.pharmacy_id', ${context.pharmacyId}, true), set_config('apotheke.actor_id', ${context.actorId || ""}, true), set_config('apotheke.actor_name', ${context.actorName}, true), set_config('apotheke.action', ${context.action || ""}, true), set_config('apotheke.reason', ${context.reason || ""}, true)`;
      return work(tx);
    },
    { maxWait: 10000, timeout: 20000 },
  );
}

export async function auditEvent(context: AuditContext, event: AuditEvent) {
  // Security/export events must persist successfully before the operation can succeed.
  return prisma.auditLog.create({
    data: {
      id: randomUUID(),
      pharmacyId: context.pharmacyId,
      actorId: context.actorId,
      actorName: context.actorName,
      action: event.action,
      entityType: event.entityType,
      entityId: event.entityId,
      summary: event.summary,
      reason: context.reason,
      metadata: event.metadata,
    },
  });
}

export function actorContext(
  user: { id: string; pharmacyId: string; name: string },
  action?: string,
  reason?: string,
): AuditContext {
  return {
    pharmacyId: user.pharmacyId,
    actorId: user.id,
    actorName: user.name,
    action,
    reason,
  };
}
