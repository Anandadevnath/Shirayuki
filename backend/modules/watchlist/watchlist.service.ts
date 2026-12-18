/**
 * Watchlist service (§6). Wraps the tested rules in `watchlist.rules.ts` with
 * persistence. Auto-management is opt-in and only runs when the caller passes
 * `autoManage: true` (driven by the user's setting).
 */

import type { WatchlistRepo, WatchlistRecord, WatchlistStatus } from "../../repositories/watchlist.repo.ts";
import {
  onPlaybackStart,
  onEpisodeCompleted,
  onManualStatusChange,
  type WatchlistRow,
} from "./watchlist.rules.ts";

export interface WatchlistItemDto {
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

export function serializeItem(r: WatchlistRecord): WatchlistItemDto {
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

export class WatchlistNotFoundError extends Error {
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
      // A manual add/update is a user action → statusSource=MANUAL.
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
        // A status change through the UI is manual → guards against auto clobber.
        const next = onManualStatusChange(toRow(existing), patch.status);
        data.status = next.status;
        data.statusSource = "MANUAL";
      }
      return serializeItem(await repo.update(userId, animeId, data));
    },

    async remove(userId: string, animeId: string): Promise<boolean> {
      return repo.remove(userId, animeId);
    },

    /**
     * Auto-management on first meaningful playback. No-op unless enabled.
     * Creates the row when the user opted into auto-add.
     */
    async onPlayback(
      userId: string,
      anime: { animeId: string; title: string; poster?: string | null; type?: string | null; totalEpisodes?: number | null },
      autoManage: boolean,
    ): Promise<void> {
      if (!autoManage) return;
      const existing = await repo.find(userId, anime.animeId);
      if (!existing) {
        await repo.upsert(userId, anime.animeId, {
          title: anime.title,
          poster: anime.poster ?? null,
          type: anime.type ?? null,
          totalEpisodes: anime.totalEpisodes ?? null,
          status: "WATCHING",
          statusSource: "AUTO",
          watchedEpisodes: 0,
        });
        return;
      }
      const next = onPlaybackStart(toRow(existing));
      if (next && next.status !== existing.status) {
        await repo.update(userId, anime.animeId, { status: next.status });
      }
    },

    /**
     * Auto-management on episode completion. Only advances progress and, when
     * the total is known + fully watched, auto-completes (never for ongoing).
     */
    async onCompleted(
      userId: string,
      animeId: string,
      episodeNumber: number,
      autoManage: boolean,
    ): Promise<void> {
      if (!autoManage) return;
      const existing = await repo.find(userId, animeId);
      if (!existing) return; // no row → nothing to auto-manage (respect manual list)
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

export type WatchlistService = ReturnType<typeof createWatchlistService>;
