import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

export class DatabaseNotConfiguredError extends Error {
  readonly code = "DB_NOT_CONFIGURED";
  constructor() {
    super("Database is not configured (DATABASE_URL is unset).");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDbConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.DATABASE_URL);
}

const globalForPrisma = globalThis as unknown as { __shirayukiPrisma?: PrismaClient };

let cached: PrismaClient | undefined;

export function getDb(env: Record<string, string | undefined> = process.env): PrismaClient {
  const url = env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();

  const existing = globalForPrisma.__shirayukiPrisma ?? cached;
  if (existing) return existing;

  const adapter = new PrismaPg({ connectionString: url });
  const client = new PrismaClient({ adapter });

  if (process.env.NODE_ENV !== "production") globalForPrisma.__shirayukiPrisma = client;
  cached = client;
  return client;
}

export type { PrismaClient };
