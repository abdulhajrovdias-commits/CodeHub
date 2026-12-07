import { PrismaClient } from "@prisma/client";
const globalDb = globalThis as typeof globalThis & { codehub?: PrismaClient };
export const db = globalDb.codehub ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalDb.codehub = db;
