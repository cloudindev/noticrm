import { PrismaClient } from "@prisma/client";

// Single PrismaClient per process. In dev, hot reloads would otherwise create a
// new client (and connection pool) on every module re-evaluation.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
