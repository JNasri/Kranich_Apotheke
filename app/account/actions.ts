"use server";
import { hashPassword, verifyPassword } from "@/lib/password";
import { requireUser } from "@/lib/access";
import { actorContext, auditEvent, withAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { consumePersistentRateLimit } from "@/lib/rate-limit";

export type AccountState = {
  status: "idle" | "success" | "error";
  message: string;
};
async function verifiedAccount(form: FormData) {
  const user = await requireUser();
  const limit = await consumePersistentRateLimit(`account:${user.id}`, {
    maxRequests: 8,
    windowMs: 60_000,
  });
  if (!limit.allowed)
    throw new Error("Bitte eine Minute warten. / Wait one minute.");
  const account = await prisma.user.findFirst({
    where: { id: user.id, pharmacyId: user.pharmacyId, active: true },
  });
  const password = String(form.get("password") || "");
  if (
    !account ||
    password.length > 256 ||
    !(await verifyPassword(password, account.password))
  ) {
    await auditEvent(actorContext(user), {
      action: "AUTH_ACCOUNT_CHANGE_DENIED",
      entityType: "Security",
      summary:
        "Kontosicherheitsprüfung fehlgeschlagen / Account security verification failed",
    });
    throw new Error(
      "Aktuelles Passwort ungültig. / Current password incorrect.",
    );
  }
  return account;
}
function failed(error: unknown): AccountState {
  return {
    status: "error",
    message:
      error instanceof Error && !error.message.includes("prisma")
        ? error.message.slice(0, 160)
        : "Änderung fehlgeschlagen. / Change failed.",
  };
}

export async function changePassword(
  _state: AccountState,
  form: FormData,
): Promise<AccountState> {
  try {
    const account = await verifiedAccount(form);
    const password = String(form.get("newPassword") || "");
    if (
      password.length < 12 ||
      password.length > 256 ||
      password !== String(form.get("confirmPassword") || "")
    )
      throw new Error(
        "Neue Passwörter müssen übereinstimmen (12–256 Zeichen). / New passwords must match (12–256 characters).",
      );
    const hashedPassword = await hashPassword(password);
    await withAudit(actorContext(account, "USER_PASSWORD_CHANGED"), (tx) =>
      tx.user.update({
        where: { id: account.id },
        data: { password: hashedPassword, sessionVersion: { increment: 1 } },
      }),
    );
    return {
      status: "success",
      message:
        "Passwort geändert. Alle Sitzungen beendet. Bitte erneut anmelden. / Password changed. All sessions ended. Sign in again.",
    };
  } catch (error) {
    return failed(error);
  }
}
