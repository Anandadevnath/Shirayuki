/**
 * Prisma singleton — the ONLY Prisma import site for the app layer.
 *
 * Prisma 7 uses a driver adapter at runtime: the pool lives in the adapter, and
 * `DATABASE_URL` should be the POOLED connection string on serverless (Vercel
 * opens many short-lived instances). Migrations use `DIRECT_URL` via
 * prisma.config.ts instead.
 *
 * Graceful degradation: when `DATABASE_URL` is absent the whole backend is
 * "disabled" — `getDb()` throws a tagged error so callers can render an explicit
 * disabled state, while browsing/playback (which never touch the DB) keep
 * working. The client is created lazily so importing this module never throws.
 */

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

/** Thrown by getDb() when no database is configured. Callers may catch it. */
export class DatabaseNotConfiguredError extends Error {
  readonly code = "DB_NOT_CONFIGURED";
  constructor() {
    super("Database is not configured (DATABASE_URL is unset).");
    this.name = "DatabaseNotConfiguredError";
  }
}

/** True when a pooled runtime connection string is present. */
export function isDbConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.DATABASE_URL);
}

const globalForPrisma = globalThis as unknown as { __shirayukiPrisma?: PrismaClient };

let cached: PrismaClient | undefined;

/**
 * Returns the shared PrismaClient, creating it on first use.
 * @throws DatabaseNotConfiguredError when DATABASE_URL is unset.
 */
export function getDb(env: Record<string, string | undefined> = process.env): PrismaClient {
  const url = env.DATABASE_URL;
  if (!url) throw new DatabaseNotConfiguredError();

  const existing = globalForPrisma.__shirayukiPrisma ?? cached;
  if (existing) return existing;

  const adapter = new PrismaPg({ connectionString: url });
  const client = new PrismaClient({ adapter });

  // Dev hot-reload would otherwise leak a client (and its pool) per edit.
  if (process.env.NODE_ENV !== "production") globalForPrisma.__shirayukiPrisma = client;
  cached = client;
  return client;
}

/** Test/dev helper: drop the cached client (does not close the pool). */
export function __resetDbForTests(): void {
  cached = undefined;
  delete globalForPrisma.__shirayukiPrisma;
}

export type { PrismaClient };
