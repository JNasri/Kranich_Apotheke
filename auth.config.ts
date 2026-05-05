import type { NextAuthConfig } from "next-auth";

type UserWithRole = {
  role?: string;
};

type SessionUserWithRole = {
  id?: string;
  role?: string;
};

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user && "role" in user) {
        token.role = (user as UserWithRole).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const sessionUser = session.user as typeof session.user &
          SessionUserWithRole;
        sessionUser.id = token.sub ?? "";
        sessionUser.role =
          typeof token.role === "string" ? token.role : undefined;
      }
      return session;
    },
  },
  providers: [], // We'll add the provider in lib/auth.ts
} satisfies NextAuthConfig;
