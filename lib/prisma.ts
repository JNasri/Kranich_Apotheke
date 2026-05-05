import { PrismaClient } from "@/app/generated/prisma/client";

// In development, Next.js hot-reloads your code on every save.
// Without this pattern, each reload would create a NEW database connection,
// and you'd quickly run out of connections.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
