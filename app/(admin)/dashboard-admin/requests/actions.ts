"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/access";
import { actorContext, withAudit } from "@/lib/audit";
import {
  reviewWhere,
  type RequestState,
} from "@/components/requests/request-model";

export async function reviewRequest(
  _previous: RequestState,
  form: FormData,
): Promise<RequestState> {
  const manager = await requireManager();
  const id = form.get("id");
  const decision = form.get("decision");
  const noteValue = form.get("reviewNote");
  const note = typeof noteValue === "string" ? noteValue.trim() : "";
  if (
    typeof id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(id) ||
    !["APPROVED", "REJECTED", "ACKNOWLEDGED"].includes(String(decision)) ||
    note.length > 1500
  )
    return { status: "error", code: "invalid" };
  try {
    const result = await withAudit(
      actorContext(manager, "REQUEST_REVIEWED"),
      async (tx) => {
        const request = await tx.employeeRequest.findFirst({
          where: {
            id,
            pharmacyId: manager.pharmacyId,
            user: { pharmacyId: manager.pharmacyId },
          },
          select: { userId: true, type: true, status: true },
        });
        if (!request || request.status !== "PENDING")
          return { status: "error", code: "conflict" } as const;
        if (request.userId === manager.id)
          return { status: "error", code: "self" } as const;
        const allowed =
          request.type === "LEAVE"
            ? ["APPROVED", "REJECTED"]
            : request.type === "SICK"
              ? ["ACKNOWLEDGED"]
              : ["ACKNOWLEDGED", "REJECTED"];
        if (!allowed.includes(String(decision)))
          return { status: "error", code: "invalid" } as const;
        const changed = await tx.employeeRequest.updateMany({
          where: reviewWhere(id, manager.pharmacyId, manager.id, request.type),
          data: {
            status: decision as "APPROVED" | "REJECTED" | "ACKNOWLEDGED",
            reviewedById: manager.id,
            reviewedAt: new Date(),
            // Sickness needs acknowledgement only; never store health details in a review note.
            reviewNote: request.type === "SICK" ? null : note || null,
          },
        });
        return changed.count === 1
          ? ({ status: "success", code: "reviewed" } as const)
          : ({ status: "error", code: "conflict" } as const);
      },
    );
    if (result.status === "success") {
      for (const path of [
        "/dashboard-admin/requests",
        "/dashboard-admin",
        "/dashboard-employee/requests",
        "/dashboard-employee",
      ])
        revalidatePath(path);
    }
    return result;
  } catch {
    return { status: "error", code: "unavailable" };
  }
}
