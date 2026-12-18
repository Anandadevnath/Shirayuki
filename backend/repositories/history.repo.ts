/**
 * Watch-history data access (§5). Prisma wrapper behind a narrow interface so
 * the playback service (which owns the rules) is unit-testable with a fake.
 */

import type { PrismaClient } from "@/lib/db";

export interface EpisodeProgressRecord {
  userId: string;
  animeId: string;
  episodeId: string;
  episodeNumber: number;
  title: string | null;
  poster: string | null;
  category: string;
  server: string;
  positionSec: number;
  durationSec: number;
  progressPct: number;
  completed: boolean;
  completedAt: Date | null;
  completionEventId: string | null;
  lastWatchedAt: Date;
  updatedAt: Date;
}

export interface HistoryRepo {
  findEpisode(userId: string, episodeId: string): Promise<EpisodeProgressRecord | null>;
  upsertEpisode(
    userId: string,
    animeId: string,
    data: Partial<EpisodeProgressRecord> & { episodeId: string },
  ): Promise<EpisodeProgressRecord>;
  upsertHistory(
    userId: string,
    animeId: string,
    data: {
      title: string;
      poster: string | null;
      episodeId: string;
      episodeNumber: number;
      category: string;
      server: string;
      seconds: number;
      duration: number;
    },
  ): Promise<void>;
  listHistory(userId: string, limit: number): Promise<unknown[]>;
  deleteHistory(userId: string, animeId: string): Promise<number>;
  listEpisodeProgress(userId: string, animeId: string): Promise<EpisodeProgressRecord[]>;
  listCompletedEpisodeIds(userId: string, animeId: string): Promise<string[]>;
}

export function createHistoryRepo(db: PrismaClient): HistoryRepo {
  return {
    async findEpisode(userId, episodeId) {
      return (await db.episodeProgress.findUnique({
        where: { userId_episodeId: { userId, episodeId } },
      })) as EpisodeProgressRecord | null;
    },

    async upsertEpisode(userId, animeId, data) {
      return (await db.episodeProgress.upsert({
        where: { userId_episodeId: { userId, episodeId: data.episodeId } },
        create: { userId, animeId, ...data } as never,
        update: { ...data, animeId } as never,
      })) as EpisodeProgressRecord;
    },

    async upsertHistory(userId, animeId, data) {
      await db.watchHistoryEntry.upsert({
        where: { userId_animeId: { userId, animeId } },
        create: { userId, animeId, ...data },
        update: data,
      });
    },

    async listHistory(userId, limit) {
      return db.watchHistoryEntry.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: limit,
      });
    },

    async deleteHistory(userId, animeId) {
      const [history, episodes] = await db.$transaction([
        db.watchHistoryEntry.deleteMany({ where: { userId, animeId } }),
        db.episodeProgress.deleteMany({ where: { userId, animeId } }),
      ]);
      return history.count + episodes.count;
    },

    async listEpisodeProgress(userId, animeId) {
      return (await db.episodeProgress.findMany({
        where: { userId, animeId },
        orderBy: { episodeNumber: "asc" },
      })) as EpisodeProgressRecord[];
    },

    async listCompletedEpisodeIds(userId, animeId) {
      const rows = await db.episodeProgress.findMany({
        where: { userId, animeId, completed: true },
        select: { episodeId: true },
      });
      return rows.map((r) => r.episodeId);
    },
  };
}
