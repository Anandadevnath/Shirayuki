import type { PrismaClient } from "@/lib/db";

export interface UserSettingsRecord {
  userId: string;
  [k: string]: unknown;
}

export interface SettingsRepo {
  find(userId: string): Promise<UserSettingsRecord | null>;
  seedDefaults(userId: string): Promise<UserSettingsRecord>;
  update(userId: string, data: Record<string, unknown>): Promise<UserSettingsRecord>;
}

export function createSettingsRepo(db: PrismaClient): SettingsRepo {
  return {
    async find(userId) {
      return (await db.userSettings.findUnique({ where: { userId } })) as UserSettingsRecord | null;
    },
    async seedDefaults(userId) {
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
