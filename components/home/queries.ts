import "server-only";

import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  HOME_INITIAL_LIMIT,
  type EmployeeItem,
  type HomeCursor,
  type HomeOverview,
  type HomePage,
  type OnDutyItem,
  type PendingItem,
} from "./types";

// Value-based cursors survive a session closing or a request being reviewed.
// Client-supplied IDs never determine the pharmacy scope.
export function parseHomeCursor(input: unknown, kind: "date" | "name") {
  if (input === null) return null;
  if (!input || typeof input !== "object") throw new Error("Invalid cursor");
  const cursor = input as Partial<HomeCursor>;
  if (
    typeof cursor.id !== "string" ||
    !cursor.id.length ||
    cursor.id.length > 200 ||
    typeof cursor.sort !== "string" ||
    cursor.sort.length > 1024
  )
    throw new Error("Invalid cursor");
  if (kind === "date") {
    const date = new Date(cursor.sort);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString() !== cursor.sort
    ) {
      throw new Error("Invalid cursor");
    }
  }
  return { id: cursor.id, sort: cursor.sort };
}

function nextCursor(
  cursor: HomeCursor | null,
  last: HomeCursor | undefined,
  length: number,
  total: number,
  limit: number,
) {
  // A full later batch may need one final empty read. Do not truncate expansion
  // using an earlier count: other managers can change the lists meanwhile.
  return last && length === limit && (cursor !== null || total > length)
    ? last
    : null;
}

export async function readOnDutyPage(
  tx: Prisma.TransactionClient,
  pharmacyId: string,
  cursor: HomeCursor | null,
  limit: number,
): Promise<HomePage<OnDutyItem>> {
  const where = {
    pharmacyId,
    voidedAt: null,
    clockIn: { not: null, lte: new Date() },
    clockOut: null,
    user: { pharmacyId, active: true, canClock: true },
  } satisfies Prisma.TimeEntryWhereInput;
  const after = cursor
    ? {
        OR: [
          { clockIn: { gt: new Date(cursor.sort) } },
          { clockIn: new Date(cursor.sort), id: { gt: cursor.id } },
        ],
      }
    : {};
  const [records, total] = await Promise.all([
    tx.timeEntry.findMany({
      where: { ...where, ...after },
      orderBy: [{ clockIn: "asc" }, { id: "asc" }],
      take: limit,
      select: { id: true, clockIn: true, user: { select: { name: true } } },
    }),
    tx.timeEntry.count({ where }),
  ]);
  const last = records.at(-1);
  return {
    items: records.map((record) => ({
      id: record.id,
      name: record.user.name,
      clockIn: record.clockIn!.toISOString(),
    })),
    total,
    nextCursor: nextCursor(
      cursor,
      last ? { id: last.id, sort: last.clockIn!.toISOString() } : undefined,
      records.length,
      total,
      limit,
    ),
  };
}

export async function readPendingPage(
  tx: Prisma.TransactionClient,
  pharmacyId: string,
  cursor: HomeCursor | null,
  limit: number,
): Promise<HomePage<PendingItem>> {
  const where = {
    pharmacyId,
    status: "PENDING",
    user: { pharmacyId },
  } satisfies Prisma.EmployeeRequestWhereInput;
  const after = cursor
    ? {
        OR: [
          { createdAt: { gt: new Date(cursor.sort) } },
          { createdAt: new Date(cursor.sort), id: { gt: cursor.id } },
        ],
      }
    : {};
  const [records, total] = await Promise.all([
    tx.employeeRequest.findMany({
      where: { ...where, ...after },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit,
      select: {
        id: true,
        type: true,
        startDate: true,
        endDate: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    tx.employeeRequest.count({ where }),
  ]);
  const last = records.at(-1);
  return {
    items: records.map((record) => ({
      id: record.id,
      name: record.user.name,
      type: record.type,
      startDate: record.startDate.toISOString(),
      endDate: record.endDate.toISOString(),
    })),
    total,
    nextCursor: nextCursor(
      cursor,
      last ? { id: last.id, sort: last.createdAt.toISOString() } : undefined,
      records.length,
      total,
      limit,
    ),
  };
}

export async function readEmployeesPage(
  tx: Prisma.TransactionClient,
  pharmacyId: string,
  cursor: HomeCursor | null,
  limit: number,
): Promise<HomePage<EmployeeItem>> {
  // Attendance-capable managers are employees too; role is not a filter.
  const where = { pharmacyId, active: true, canClock: true };
  const after = cursor
    ? {
        OR: [
          { name: { gt: cursor.sort } },
          { name: cursor.sort, id: { gt: cursor.id } },
        ],
      }
    : {};
  const [records, total] = await Promise.all([
    tx.user.findMany({
      where: { ...where, ...after },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: limit,
      select: { id: true, name: true },
    }),
    tx.user.count({ where }),
  ]);
  const last = records.at(-1);
  return {
    items: records,
    total,
    nextCursor: nextCursor(
      cursor,
      last ? { id: last.id, sort: last.name } : undefined,
      records.length,
      total,
      limit,
    ),
  };
}

export async function readHomeOverview(
  pharmacyId: string,
): Promise<HomeOverview> {
  // Counts and initial rows share a snapshot, even during a clock or review.
  return prisma.$transaction(
    async (tx) => {
      const [onDuty, pending, employees] = await Promise.all([
        readOnDutyPage(tx, pharmacyId, null, HOME_INITIAL_LIMIT),
        readPendingPage(tx, pharmacyId, null, HOME_INITIAL_LIMIT),
        readEmployeesPage(tx, pharmacyId, null, HOME_INITIAL_LIMIT),
      ]);
      return { onDuty, pending, employees, serverNow: Date.now() };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
