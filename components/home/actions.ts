"use server";

import type { Prisma } from "@/app/generated/prisma/client";
import { requireManager } from "@/lib/access";
import { actorContext, auditEvent } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import {
  parseHomeCursor,
  readEmployeesPage,
  readOnDutyPage,
  readPendingPage,
} from "./queries";
import { HOME_BATCH_SIZE, type HomePage } from "./types";

async function readAndAudit<T>(
  manager: Awaited<ReturnType<typeof requireManager>>,
  widget: "on-duty" | "pending" | "employees",
  read: (tx: Prisma.TransactionClient) => Promise<HomePage<T>>,
) {
  const page = await prisma.$transaction(read, {
    isolationLevel: "RepeatableRead",
  });
  await auditEvent(actorContext(manager), {
    action: "READ",
    entityType: "Home",
    summary: "Expanded Home list",
    metadata: { widget, count: page.items.length },
  });
  return page;
}

export async function loadOnDutyPage(cursor: unknown = null) {
  const manager = await requireManager();
  const after = parseHomeCursor(cursor, "date");
  return readAndAudit(manager, "on-duty", (tx) =>
    readOnDutyPage(tx, manager.pharmacyId, after, HOME_BATCH_SIZE),
  );
}

export async function loadPendingPage(cursor: unknown = null) {
  const manager = await requireManager();
  const after = parseHomeCursor(cursor, "date");
  return readAndAudit(manager, "pending", (tx) =>
    readPendingPage(tx, manager.pharmacyId, after, HOME_BATCH_SIZE),
  );
}

export async function loadEmployeesPage(cursor: unknown = null) {
  const manager = await requireManager();
  const after = parseHomeCursor(cursor, "name");
  return readAndAudit(manager, "employees", (tx) =>
    readEmployeesPage(tx, manager.pharmacyId, after, HOME_BATCH_SIZE),
  );
}
