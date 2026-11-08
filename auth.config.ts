import type { NextAuthConfig } from "next-auth";

type Identity = { role?: string; pharmacyId?: string; sessionVersion?: number };
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const identity = user as typeof user & Identity;
        token.role = identity.role;
        token.pharmacyId = identity.pharmacyId;
        token.sessionVersion = identity.sessionVersion;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user)
        Object.assign(session.user, {
          id: token.sub,
          role: token.role,
          pharmacyId: token.pharmacyId,
          sessionVersion: token.sessionVersion,
        });
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
