"use server";
import { randomUUID, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { getPharmacy } from "@/lib/pharmacy";
import { getTerminalDevice } from "@/lib/devices";
import { pinLookup } from "@/lib/security";
import { auditEvent, withAudit } from "@/lib/audit";
import { lockEmployee } from "@/lib/attendance";
import { formatClockTimeInAppTimeZone } from "@/lib/app-time";
import {
  consumePersistentRateLimit,
  getClientIpFromHeaders,
} from "@/lib/rate-limit";

export type ClockEvent = "clock-in" | "clock-out";
export type ClockLookupState =
  | { status: "idle" | "error"; message: string; employee?: never }
  | {
      status: "success";
      message: string;
      employee: { name: string; clockedIn: boolean };
    };
export type ClockActionState =
  | {
      status: "idle" | "error";
      message: string;
      employee?: never;
      event?: never;
      time?: never;
    }
  | {
      status: "success";
      message: string;
      employee: { name: string };
      event: ClockEvent;
      time: string;
    };

async function identify(code: string) {
  const pharmacy = await getPharmacy();
  const device = await getTerminalDevice();
  const context = {
    pharmacyId: pharmacy.id,
    actorName: device ? `Terminal · ${device.name}` : "Unbekannt / Unknown",
  };
  const ip = getClientIpFromHeaders(await headers());
  const limit = await consumePersistentRateLimit(
    `pin:${pharmacy.id}:${device?.id || ip}`,
    { maxRequests: 60, windowMs: 60_000 },
  );
  if (!limit.allowed) {
    if (limit.firstBlocked)
      await auditEvent(context, {
        action: "TERMINAL_RATE_LIMITED",
        entityType: "Security",
        summary: "Terminal-Anfragen begrenzt / Terminal requests throttled",
      });
    return {
      error:
        "Zu viele Versuche. Bitte eine Minute warten. / Too many attempts. Wait one minute.",
    };
  }
  if (!device) {
    await auditEvent(context, {
      action: "TERMINAL_ACCESS_DENIED",
      entityType: "Security",
      summary: "Nicht gekoppeltes Terminal / Unpaired terminal denied",
    });
    return {
      error:
        "Dieses Gerät muss zuerst gekoppelt werden. / Pair this device first.",
    };
  }
  if (!/^\d{3,6}$/.test(code))
    return {
      error: "Bitte einen gültigen Code eingeben. / Enter a valid code.",
    };
  const failures = await prisma.rateLimitBucket.findUnique({
    where: { key: failureKey(device.id) },
  });
  if (failures && failures.resetAt > new Date() && failures.count >= 8)
    return {
      error:
        "Zu viele falsche Codes. Bitte eine Minute warten. / Too many incorrect codes. Wait one minute.",
    };
  const user = await prisma.user.findFirst({
    where: {
      pharmacyId: pharmacy.id,
      active: true,
      canClock: true,
      OR: [
        { codeLookup: pinLookup(pharmacy.id, code) },
        { employeeCode: code },
      ],
    },
  });
  if (!user || (user.pinHash && !(await bcrypt.compare(code, user.pinHash)))) {
    await consumePersistentRateLimit(`pin-failure:${device.id}`, {
      maxRequests: 8,
      windowMs: 60_000,
    });
    await auditEvent(context, {
      action: "TERMINAL_PIN_FAILED",
      entityType: "Security",
      entityId: device.id,
      summary: "Ungültiger Mitarbeitercode / Invalid employee code",
    });
    return { error: "Code nicht erkannt. / Code not recognized." };
  }
  if (user.employeeCode) {
    await withAudit(
      { ...context, actorId: user.id, action: "USER_PIN_UPGRADED" },
      async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            pinHash: await bcrypt.hash(code, 12),
            codeLookup: pinLookup(pharmacy.id, code),
            employeeCode: null,
          },
        });
      },
    );
  }
  return { user, device, pharmacy };
}
// Keep hashing equivalent to the persistent limiter without retaining raw network/device identifiers.
function failureKey(deviceId: string) {
  return createHash("sha256").update(`pin-failure:${deviceId}`).digest("hex");
}

export async function findEmployeeByCode(
  code: string,
): Promise<ClockLookupState> {
  const found = await identify(code);
  if ("error" in found) return { status: "error", message: found.error! };
  const open = await prisma.timeEntry.findFirst({
    where: {
      pharmacyId: found.pharmacy.id,
      userId: found.user.id,
      clockOut: null,
      clockIn: { not: null },
      voidedAt: null,
    },
    select: { id: true },
  });
  await auditEvent(
    {
      pharmacyId: found.pharmacy.id,
      actorId: found.user.id,
      actorName: found.user.name,
    },
    {
      action: "TERMINAL_PIN_VERIFIED",
      entityType: "Device",
      entityId: found.device.id,
      summary:
        "Mitarbeiter am Terminal erkannt / Employee identified at terminal",
    },
  );
  return {
    status: "success",
    message: "",
    employee: { name: found.user.name, clockedIn: Boolean(open) },
  };
}

export async function recordClockEvent(
  code: string,
  event: ClockEvent,
  requestId?: string,
): Promise<ClockActionState> {
  if (event !== "clock-in" && event !== "clock-out")
    return { status: "error", message: "Ungültige Aktion / Invalid action" };
  const found = await identify(code);
  if ("error" in found) return { status: "error", message: found.error! };
  const { user, device, pharmacy } = found;
  const id = requestId || randomUUID();
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(id))
    return { status: "error", message: "Ungültige Anfrage / Invalid request" };
  const context = {
    pharmacyId: pharmacy.id,
    actorId: user.id,
    actorName: user.name,
    action: event === "clock-in" ? "CLOCK_IN" : "CLOCK_OUT",
  };
  const t = await getTranslations("ClockActions");
  try {
    const result = await withAudit(context, async (tx) => {
      await lockEmployee(tx, user.id);
      const receipt = await tx.clockReceipt.findUnique({
        where: { id: `${device.id}:${id}` },
      });
      if (receipt) {
        if (receipt.userId !== user.id || receipt.event !== event)
          throw new Error("Anfrage bereits verwendet / Request already used");
        return receipt.result as unknown as ClockActionState;
      }
      // Recheck after acquiring the lock: revocation/deactivation cannot race an already queued punch.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id"=${user.id} FOR UPDATE`;
      const liveUser = await tx.user.findFirst({
        where: {
          id: user.id,
          pharmacyId: pharmacy.id,
          active: true,
          canClock: true,
        },
      });
      const liveDevices = await tx.$queryRaw<
        Array<{ id: string }>
      >`SELECT "id" FROM "Device" WHERE "id"=${device.id} AND "pharmacyId"=${pharmacy.id} AND "revokedAt" IS NULL FOR UPDATE`;
      const liveDevice = liveDevices[0];
      if (!liveUser || !liveDevice)
        throw new Error("Zugriff wurde widerrufen / Access revoked");
      const open = await tx.timeEntry.findFirst({
        where: {
          pharmacyId: pharmacy.id,
          userId: user.id,
          clockIn: { not: null },
          clockOut: null,
          voidedAt: null,
        },
      });
      const now = new Date();
      if (event === "clock-in") {
        if (open) throw new Error(t("alreadyClockedIn", { name: user.name }));
        await tx.timeEntry.create({
          data: {
            pharmacyId: pharmacy.id,
            userId: user.id,
            clockIn: now,
            source: `TERMINAL:${device.id}`,
          },
        });
      } else {
        if (!open) throw new Error(t("notClockedIn", { name: user.name }));
        await tx.timeEntry.update({
          where: { id: open.id },
          data: { clockOut: now },
        });
      }
      const time = formatClockTimeInAppTimeZone(now);
      const result: ClockActionState = {
        status: "success",
        message: t(event === "clock-in" ? "clockedIn" : "clockedOut", {
          name: user.name,
          time,
        }),
        employee: { name: user.name },
        event,
        time,
      };
      await tx.clockReceipt.create({
        data: {
          id: `${device.id}:${id}`,
          pharmacyId: pharmacy.id,
          deviceId: device.id,
          userId: user.id,
          event,
          result,
        },
      });
      return result;
    });
    revalidatePath("/terminal");
    revalidatePath("/dashboard-admin");
    revalidatePath("/dashboard-employee");
    return result;
  } catch (error) {
    const message =
      error instanceof Error &&
      !error.message.includes("prisma") &&
      !error.message.includes("Invalid")
        ? error.message.slice(0, 200)
        : "Buchung fehlgeschlagen. Bitte erneut versuchen. / Punch failed. Try again.";
    await auditEvent(context, {
      action: "CLOCK_EVENT_REJECTED",
      entityType: "TimeEntry",
      summary: "Zeitbuchung abgelehnt / Attendance event rejected",
      metadata: { event },
    });
    return { status: "error", message };
  }
}

export async function getTerminalSnapshot() {
  const device = await getTerminalDevice();
  if (!device) return null;
  const pharmacy = await getPharmacy();
  const entries = pharmacy.showPresence
    ? await prisma.timeEntry.findMany({
        where: {
          pharmacyId: pharmacy.id,
          clockIn: { not: null },
          clockOut: null,
          voidedAt: null,
          user: { active: true },
        },
        orderBy: { user: { name: "asc" } },
        select: {
          userId: true,
          clockIn: true,
          user: { select: { name: true } },
        },
      })
    : [];
  return {
    employees: entries.map((entry) => ({
      id: entry.userId,
      name: entry.user.name,
      clockIn: entry.clockIn!.toISOString(),
    })),
    deviceName: device.name,
    showPresence: pharmacy.showPresence,
  };
}
