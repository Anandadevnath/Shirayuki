/**
 * Watchlist data access (§6). Prisma wrapper behind a narrow interface.
 */

import type { PrismaClient } from "@/lib/db";

export type WatchlistStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";
export type StatusSource = "MANUAL" | "AUTO";

export interface WatchlistRecord {
  userId: string;
  animeId: string;
  title: string;
  poster: string | null;
  type: string | null;
  totalEpisodes: number | null;
  watchedEpisodes: number;
  lastWatchedEp: number | null;
  status: WatchlistStatus;
  statusSource: StatusSource;
  addedAt: Date;
  updatedAt: Date;
}

export interface WatchlistRepo {
  find(userId: string, animeId: string): Promise<WatchlistRecord | null>;
  list(userId: string, opts?: { status?: WatchlistStatus }): Promise<WatchlistRecord[]>;
  upsert(userId: string, animeId: string, data: Partial<WatchlistRecord> & { title: string }): Promise<WatchlistRecord>;
  update(userId: string, animeId: string, data: Partial<WatchlistRecord>): Promise<WatchlistRecord>;
  remove(userId: string, animeId: string): Promise<boolean>;
}

export function createWatchlistRepo(db: PrismaClient): WatchlistRepo {
  return {
    async find(userId, animeId) {
      return (await db.watchlistEntry.findUnique({
        where: { userId_animeId: { userId, animeId } },
      })) as WatchlistRecord | null;
    },
    async list(userId, opts) {
      return (await db.watchlistEntry.findMany({
        where: { userId, ...(opts?.status ? { status: opts.status } : {}) },
        orderBy: { updatedAt: "desc" },
      })) as WatchlistRecord[];
    },
    async upsert(userId, animeId, data) {
      return (await db.watchlistEntry.upsert({
        where: { userId_animeId: { userId, animeId } },
        create: { userId, animeId, ...data } as never,
        update: data as never,
      })) as WatchlistRecord;
    },
    async update(userId, animeId, data) {
      return (await db.watchlistEntry.update({
        where: { userId_animeId: { userId, animeId } },
        data: data as never,
      })) as WatchlistRecord;
    },
    async remove(userId, animeId) {
      const res = await db.watchlistEntry.deleteMany({ where: { userId, animeId } });
      return res.count > 0;
    },
  };
}
