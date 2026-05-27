import NextAuth, { CredentialsSignin } from "next-auth";
import { authConfig } from "@/auth.config";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import {
  consumeRateLimit,
  getClientIpFromHeaders,
  getRateLimitStatus,
  resetRateLimit,
} from "./rate-limit";

class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

const loginRateLimit = {
  maxRequests: 5,
  windowMs: 30 * 1000,
};

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const ip = getClientIpFromHeaders(request.headers);
        const rateLimitKey = `login:${ip}`;
        const rateLimit = getRateLimitStatus(rateLimitKey, loginRateLimit);

        if (!rateLimit.allowed) {
          throw new RateLimitedSignin();
        }

        const username = String(credentials?.username ?? "").trim();
        const password = String(credentials?.password ?? "");

        if (!username || !password) {
          consumeRateLimit(rateLimitKey, loginRateLimit);
          return null;
        }

        const user = await prisma.user.findFirst({
          where: {
            username: {
              equals: username,
              mode: "insensitive",
            },
          },
          select: {
            id: true,
            name: true,
            password: true,
            role: true,
          },
        });

        if (!user) {
          consumeRateLimit(rateLimitKey, loginRateLimit);
          return null;
        }

        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
          consumeRateLimit(rateLimitKey, loginRateLimit);
          return null;
        }

        resetRateLimit(rateLimitKey);

        return {
          id: user.id,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
});
