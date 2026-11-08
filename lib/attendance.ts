import type { Prisma } from "@/app/generated/prisma/client";

export async function lockEmployee(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
}

export function durationMilliseconds(
  clockIn: Date,
  clockOut: Date | null,
  from: Date,
  to: Date,
  now = new Date(),
) {
  return Math.max(
    0,
    Math.min((clockOut || now).getTime(), to.getTime()) -
      Math.max(clockIn.getTime(), from.getTime()),
  );
}

export function validateIntervals(
  intervals: Array<{ clockIn: Date; clockOut: Date | null }>,
) {
  const sorted = [...intervals].sort(
    (a, b) => a.clockIn.getTime() - b.clockIn.getTime(),
  );
  for (let i = 0; i < sorted.length; i++) {
    const row = sorted[i];
    if (
      !Number.isFinite(row.clockIn.getTime()) ||
      (row.clockOut &&
        (!Number.isFinite(row.clockOut.getTime()) ||
          row.clockOut <= row.clockIn))
    )
      return false;
    if (
      i &&
      (sorted[i - 1].clockOut === null ||
        sorted[i - 1].clockOut!.getTime() > row.clockIn.getTime())
    )
      return false;
  }
  return true;
}
