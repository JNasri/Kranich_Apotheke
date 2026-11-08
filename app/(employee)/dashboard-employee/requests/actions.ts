"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/access";
import { actorContext, withAudit } from "@/lib/audit";
import {
  cancellationWhere,
  parseRequestInput,
  type RequestState,
} from "@/components/requests/request-model";

function refreshRequests() {
  for (const path of [
    "/dashboard-employee/requests",
    "/dashboard-employee",
    "/dashboard-admin/requests",
    "/dashboard-admin",
  ])
    revalidatePath(path);
}

export async function createRequest(
  _previous: RequestState,
  form: FormData,
): Promise<RequestState> {
  const user = await requireUser();
  const input = parseRequestInput(form);
  if (input.error) return { status: "error", code: input.error };
  try {
    const result = await withAudit(
      actorContext(user, "REQUEST_CREATED"),
      async (tx) => {
        // Serialize repeat submissions and the outstanding-request limit for this requester.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`requests:${user.pharmacyId}:${user.id}`}, 0))`;
        const where = {
          pharmacyId: user.pharmacyId,
          userId: user.id,
          status: "PENDING" as const,
        };
        const [count, duplicate] = await Promise.all([
          tx.employeeRequest.count({ where }),
          tx.employeeRequest.findFirst({
            where: {
              ...where,
              type: input.data.type,
              startDate: input.data.startDate,
              endDate: input.data.endDate,
            },
            select: { id: true },
          }),
        ]);
        if (duplicate) return { status: "error", code: "conflict" } as const;
        if (count >= 30) return { status: "error", code: "limit" } as const;
        await tx.employeeRequest.create({
          data: { ...input.data, pharmacyId: user.pharmacyId, userId: user.id },
        });
        return { status: "success", code: "saved" } as const;
      },
    );
    if (result.status === "success") refreshRequests();
    return result;
  } catch {
    return { status: "error", code: "unavailable" };
  }
}

export async function cancelRequest(
  _previous: RequestState,
  form: FormData,
): Promise<RequestState> {
  const user = await requireUser();
  const id = form.get("id");
  if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(id))
    return { status: "error", code: "invalid" };
  try {
    const result = await withAudit(
      actorContext(user, "REQUEST_CANCELLED"),
      async (tx) => {
        const changed = await tx.employeeRequest.updateMany({
          where: cancellationWhere(id, user.pharmacyId, user.id),
          data: { status: "CANCELLED" },
        });
        return changed.count === 1
          ? ({ status: "success", code: "cancelled" } as const)
          : ({ status: "error", code: "conflict" } as const);
      },
    );
    if (result.status === "success") refreshRequests();
    return result;
  } catch {
    return { status: "error", code: "unavailable" };
  }
}
