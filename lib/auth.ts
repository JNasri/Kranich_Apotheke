import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyPassword } from "@/lib/password";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { getPharmacy } from "@/lib/pharmacy";
import { auditEvent } from "@/lib/audit";
import {
  consumePersistentRateLimit,
  getClientIpFromHeaders,
  resetPersistentRateLimit,
} from "@/lib/rate-limit";

class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}
export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const pharmacy = await getPharmacy();
        const context = {
          pharmacyId: pharmacy.id,
          actorName: "Unbekannt / Unknown",
        };
        const key = `login:${pharmacy.id}:${getClientIpFromHeaders(request.headers)}`;
        const limit = await consumePersistentRateLimit(key, {
          maxRequests: 8,
          windowMs: 60_000,
        });
        if (!limit.allowed) {
          if (limit.firstBlocked)
            await auditEvent(context, {
              action: "AUTH_LOGIN_BLOCKED",
              entityType: "Security",
              summary:
                "Anmeldung nach zu vielen Versuchen gesperrt / Login rate limited",
            });
          throw new RateLimitedSignin();
        }
        const username = String(credentials?.username || "")
          .trim()
          .toLowerCase()
          .slice(0, 80);
        const password = String(credentials?.password || "");
        const user = await prisma.user.findFirst({
          where: {
            pharmacyId: pharmacy.id,
            username: { equals: username, mode: "insensitive" },
          },
        });
        // Run a password comparison even for unknown accounts to reduce timing differences.
        const matches =
          password.length <= 256 &&
          (await verifyPassword(
            password,
            user?.password ||
              "$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.",
          ));
        if (!user || !user.active || !matches) {
          await auditEvent(context, {
            action: "AUTH_LOGIN_FAILED",
            entityType: "Security",
            summary: "Anmeldung fehlgeschlagen / Login failed",
          });
          return null;
        }
        await auditEvent(
          { ...context, actorId: user.id, actorName: user.name },
          {
            action: "AUTH_LOGIN_SUCCEEDED",
            entityType: "User",
            entityId: user.id,
            summary: "Erfolgreich angemeldet / Signed in",
          },
        );
        await resetPersistentRateLimit(key);
        return {
          id: user.id,
          name: user.name,
          role: user.role,
          pharmacyId: user.pharmacyId,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  events: {
    async signOut(message) {
      if (!("token" in message) || !message.token) return;
      const token = message.token;
      if (typeof token.pharmacyId !== "string") return;
      await auditEvent(
        {
          pharmacyId: token.pharmacyId,
          actorId: token.sub,
          actorName: String(token.name || "Benutzer / User"),
        },
        {
          action: "AUTH_LOGOUT",
          entityType: "User",
          entityId: token.sub,
          summary: "Abgemeldet / Signed out",
        },
      );
    },
  },
});
