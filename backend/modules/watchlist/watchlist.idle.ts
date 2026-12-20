import type { PrismaClient } from "@/lib/db";
import { AUTO_STATUS } from "../../config/constants.ts";
import { syncBookmarkToAniList } from "../integrations/anilist/anilist.bookmark.job.ts";
import { syncBookmarkToMal } from "../integrations/myanimelist/mal.bookmark.job.ts";
import { onIdle, type WatchlistStatus } from "./watchlist.rules.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function applyIdleStatuses(db: PrismaClient, userId?: string): Promise<number> {
  const entries = await db.watchlistEntry.findMany({
    where: { ...(userId ? { userId } : {}), statusSource: "AUTO", status: { in: ["WATCHING", "ON_HOLD"] } },
    orderBy: { updatedAt: "asc" },
    take: AUTO_STATUS.SWEEP_LIMIT,
  });
  if (!entries.length) return 0;

  const userIds = [...new Set(entries.map((e) => e.userId))];
  const [history, settings] = await Promise.all([
    db.watchHistoryEntry.groupBy({
      by: ["userId", "animeId"],
      where: { userId: { in: userIds }, animeId: { in: entries.map((e) => e.animeId) } },
      _max: { updatedAt: true },
    }),
    db.userSettings.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, autoManageWatchlist: true },
    }),
  ]);
  const lastSeen = new Map(history.map((h) => [`${h.userId}:${h.animeId}`, h._max.updatedAt]));
  const disabled = new Set(settings.filter((s) => !s.autoManageWatchlist).map((s) => s.userId));

  let changed = 0;
  const now = Date.now();
  for (const entry of entries) {
    if (disabled.has(entry.userId)) continue;
    const last = lastSeen.get(`${entry.userId}:${entry.animeId}`) ?? entry.addedAt;
    const next = onIdle(
      {
        status: entry.status,
        statusSource: "auto",
        watchedEpisodes: entry.watchedEpisodes,
        totalEpisodes: entry.totalEpisodes,
        lastWatchedEp: entry.lastWatchedEp,
      },
      (now - last.getTime()) / DAY_MS,
    );
    if (!next || next === (entry.status as WatchlistStatus)) continue;

    await db.watchlistEntry.update({
      where: { userId_animeId: { userId: entry.userId, animeId: entry.animeId } },
      data: { status: next },
    });
    changed++;
    const bookmark = { animeId: entry.animeId, title: entry.title, type: entry.type };
    void syncBookmarkToAniList(db, entry.userId, bookmark).catch(() => {});
    void syncBookmarkToMal(db, entry.userId, bookmark).catch(() => {});
  }
  return changed;
}
