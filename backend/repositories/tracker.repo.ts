/**
 * TrackerConnection data access. Stores ENCRYPTED tokens; never returns
 * plaintext tokens to callers other than the sync/OAuth services that need them.
 *
 * Providers: AniList and MyAnimeList.
 */

import type { PrismaClient } from "@/lib/db";

export type TrackerProvider = "ANILIST" | "MYANIMELIST";

export interface TrackerConnectionRecord {
  id: string;
  userId: string;
  provider: string;
  accessTokenEnc: string;
  refreshTokenEnc: string | null;
  expiresAt: Date | null;
  scope: string | null;
  trackerUserId: string | null;
  trackerUsername: string | null;
  revoked: boolean;
  lastSyncAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function createTrackerRepo(db: PrismaClient) {
  return {
    async find(userId: string, provider: TrackerProvider): Promise<TrackerConnectionRecord | null> {
      return (await db.trackerConnection.findUnique({
        where: { userId_provider: { userId, provider } },
      })) as TrackerConnectionRecord | null;
    },

    async upsertTokens(
      userId: string,
      provider: TrackerProvider,
      data: {
        accessTokenEnc: string;
        refreshTokenEnc: string | null;
        expiresAt: Date | null;
        scope: string | null;
        trackerUserId?: string | null;
        trackerUsername?: string | null;
      },
    ): Promise<TrackerConnectionRecord> {
      return (await db.trackerConnection.upsert({
        where: { userId_provider: { userId, provider } },
        create: { userId, provider, revoked: false, ...data },
        update: { revoked: false, ...data },
      })) as TrackerConnectionRecord;
    },

    async markRevoked(userId: string, provider: TrackerProvider): Promise<void> {
      await db.trackerConnection.updateMany({ where: { userId, provider }, data: { revoked: true } });
    },

    async touchLastSync(userId: string, provider: TrackerProvider): Promise<void> {
      await db.trackerConnection.updateMany({ where: { userId, provider }, data: { lastSyncAt: new Date() } });
    },

    async remove(userId: string, provider: TrackerProvider): Promise<void> {
      await db.trackerConnection.deleteMany({ where: { userId, provider } });
    },
  };
}

export type TrackerRepo = ReturnType<typeof createTrackerRepo>;
