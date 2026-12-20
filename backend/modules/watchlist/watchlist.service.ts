import type { WatchlistRepo, WatchlistRecord, WatchlistStatus } from "../../repositories/watchlist.repo.ts";
import {
  onPlaybackStart,
  onEpisodeCompleted,
  onManualStatusChange,
  type WatchlistRow,
} from "./watchlist.rules.ts";

interface WatchlistItemDto {
  animeId: string;
  title: string;
  poster: string | null;
  type: string | null;
  totalEpisodes: number | null;
  watchedEpisodes: number;
  lastWatchedEp: number | null;
  status: WatchlistStatus;
  statusSource: "manual" | "auto";
  addedAt: string;
  updatedAt: string;
}

function toRow(r: WatchlistRecord): WatchlistRow {
  return {
    status: r.status,
    statusSource: r.statusSource === "MANUAL" ? "manual" : "auto",
    watchedEpisodes: r.watchedEpisodes,
    totalEpisodes: r.totalEpisodes,
    lastWatchedEp: r.lastWatchedEp,
  };
}

function serializeItem(r: WatchlistRecord): WatchlistItemDto {
  return {
    animeId: r.animeId,
    title: r.title,
    poster: r.poster,
    type: r.type,
    totalEpisodes: r.totalEpisodes,
    watchedEpisodes: r.watchedEpisodes,
    lastWatchedEp: r.lastWatchedEp,
    status: r.status,
    statusSource: r.statusSource === "MANUAL" ? "manual" : "auto",
    addedAt: r.addedAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

class WatchlistNotFoundError extends Error {
  readonly code = "WATCHLIST_NOT_FOUND";
  constructor() {
    super("That title is not in your watchlist.");
    this.name = "WatchlistNotFoundError";
  }
}

export function createWatchlistService(repo: WatchlistRepo) {
  return {
    async list(userId: string, opts?: { status?: WatchlistStatus }): Promise<WatchlistItemDto[]> {
      return (await repo.list(userId, opts)).map(serializeItem);
    },

    async upsertManual(
      userId: string,
      input: {
        animeId: string;
        title: string;
        poster?: string | null;
        type?: string | null;
        totalEpisodes?: number | null;
        status?: WatchlistStatus;
      },
    ): Promise<WatchlistItemDto> {
      const existing = await repo.find(userId, input.animeId);
      const status = input.status ?? existing?.status ?? "PLANNING";
      const row = await repo.upsert(userId, input.animeId, {
        title: input.title,
        poster: input.poster ?? null,
        type: input.type ?? null,
        totalEpisodes: input.totalEpisodes ?? existing?.totalEpisodes ?? null,
        status,
        statusSource: "MANUAL",
      });
      return serializeItem(row);
    },

    async patch(
      userId: string,
      animeId: string,
      patch: { status?: WatchlistStatus; watchedEpisodes?: number; totalEpisodes?: number | null },
    ): Promise<WatchlistItemDto> {
      const existing = await repo.find(userId, animeId);
      if (!existing) throw new WatchlistNotFoundError();
      const data: Partial<WatchlistRecord> = {};
      if (patch.watchedEpisodes !== undefined) data.watchedEpisodes = Math.max(0, Math.floor(patch.watchedEpisodes));
      if (patch.totalEpisodes !== undefined) data.totalEpisodes = patch.totalEpisodes;
      if (patch.status !== undefined) {
        const next = onManualStatusChange(toRow(existing), patch.status);
        data.status = next.status;
        data.statusSource = "MANUAL";
      }
      return serializeItem(await repo.update(userId, animeId, data));
    },

    async remove(userId: string, animeId: string): Promise<boolean> {
      return repo.remove(userId, animeId);
    },

    async onPlayback(
      userId: string,
      anime: { animeId: string; title: string; poster?: string | null; type?: string | null; totalEpisodes?: number | null; positionSec?: number },
      autoManage: boolean,
      resolveMeta?: () => Promise<{ type: string | null; totalEpisodes: number | null } | null>,
    ): Promise<boolean> {
      if (!autoManage) return false;
      const existing = await repo.find(userId, anime.animeId);
      if (!existing) {
        const meta = await resolveMeta?.().catch(() => null);
        await repo.upsert(userId, anime.animeId, {
          title: anime.title,
          poster: anime.poster ?? null,
          type: anime.type ?? meta?.type ?? null,
          totalEpisodes: anime.totalEpisodes ?? meta?.totalEpisodes ?? null,
          status: onPlaybackStart(null, anime.positionSec)?.status ?? "WATCHING",
          statusSource: "AUTO",
          watchedEpisodes: 0,
        });
        return true;
      }
      if (existing.totalEpisodes === null && resolveMeta) {
        const meta = await resolveMeta().catch(() => null);
        if (meta?.totalEpisodes) {
          await repo.update(userId, anime.animeId, { totalEpisodes: meta.totalEpisodes, type: existing.type ?? meta.type });
        }
      }
      const next = onPlaybackStart(toRow(existing), anime.positionSec);
      if (next && next.status !== existing.status) {
        await repo.update(userId, anime.animeId, { status: next.status });
        return true;
      }
      return false;
    },

    async onCompleted(
      userId: string,
      animeId: string,
      episodeNumber: number,
      autoManage: boolean,
    ): Promise<void> {
      if (!autoManage) return;
      const existing = await repo.find(userId, animeId);
      if (!existing) return;
      const { next, changed } = onEpisodeCompleted(toRow(existing), episodeNumber);
      if (!changed) return;
      await repo.update(userId, animeId, {
        status: next.status,
        watchedEpisodes: next.watchedEpisodes,
        lastWatchedEp: next.lastWatchedEp,
      });
    },
  };
}
