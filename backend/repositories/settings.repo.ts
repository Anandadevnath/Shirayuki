/**
 * Settings data access. Thin Prisma wrapper — no business rules here, so the
 * service stays unit-testable against a fake repo.
 */

import type { PrismaClient } from "@/lib/db";

export interface UserSettingsRecord {
  userId: string;
  [k: string]: unknown;
}

export interface SettingsRepo {
  /** Read the settings row, or null if it was never seeded. */
  find(userId: string): Promise<UserSettingsRecord | null>;
  /** Create-with-defaults (idempotent: no-op if the row exists). */
  seedDefaults(userId: string): Promise<UserSettingsRecord>;
  update(userId: string, data: Record<string, unknown>): Promise<UserSettingsRecord>;
}

export function createSettingsRepo(db: PrismaClient): SettingsRepo {
  return {
    async find(userId) {
      return (await db.userSettings.findUnique({ where: { userId } })) as UserSettingsRecord | null;
    },
    async seedDefaults(userId) {
      // upsert so a concurrent first-read can't race into a unique violation.
      return (await db.userSettings.upsert({
        where: { userId },
        update: {},
        create: { userId },
      })) as UserSettingsRecord;
    },
    async update(userId, data) {
      return (await db.userSettings.update({ where: { userId }, data })) as UserSettingsRecord;
    },
  };
}
