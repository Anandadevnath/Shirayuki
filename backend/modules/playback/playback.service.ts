/**
 * Playback service (§5). Turns a raw progress write into a persisted upsert,
 * applying the monotonic guard + completion rule from `playback.rules.ts`.
 *
 * Perf: this runs OFF the media path (the client throttles to the 5s cadence and
 * the route is fire-and-forget). Nothing here is awaited by playback.
 *
 * Identity: keys on provider ids only (animeId slug + opaque episodeId). Never
 * parses episodeId, never stores stream URLs.
 */

import type { HistoryRepo, EpisodeProgressRecord } from "../../repositories/history.repo.ts";
import {
  decideCompletion,
  mergeProgress,
  progressPct,
  type ExistingProgress,
  type ProgressInput,
} from "./playback.rules.ts";
import { TRACKING } from "../../config/constants.ts";

export interface ProgressWriteResult {
  accepted: boolean;
  completed: boolean;
  newlyCompleted: boolean;
  progressPct: number;
  completionEventId: string | null;
  animeId: string;
  episodeId: string;
}

export interface PlaybackService {
  recordProgress(input: ProgressInput, thresholdPct: number): Promise<ProgressWriteResult>;
  markWatched(
    userId: string,
    animeId: string,
    episode: { episodeId: string; episodeNumber: number; title?: string | null; poster?: string | null },
  ): Promise<ProgressWriteResult>;
  getResume(userId: string, episodeId: string): Promise<{ positionSec: number; durationSec: number }>;
}

function toExisting(row: EpisodeProgressRecord | null): ExistingProgress | null {
  if (!row) return null;
  return {
    positionSec: row.positionSec,
    durationSec: row.durationSec,
    completed: row.completed,
    lastWatchedAt: row.lastWatchedAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
    completionEventId: row.completionEventId,
  };
}

export function createPlaybackService(repo: HistoryRepo, now: () => number = Date.now): PlaybackService {
  return {
    async recordProgress(input, thresholdPct = TRACKING.DEFAULT_COMPLETION_THRESHOLD) {
      // Ignore trivially-early writes (matches the local MIN_PERSIST_SECONDS rule).
      if (input.positionSec < TRACKING.MIN_PERSIST_SECONDS) {
        return {
          accepted: false,
          completed: false,
          newlyCompleted: false,
          progressPct: 0,
          completionEventId: null,
          animeId: input.animeId,
          episodeId: input.episodeId,
        };
      }

      const existingRow = await repo.findEpisode(input.userId, input.episodeId);
      const existing = toExisting(existingRow);

      const merged = mergeProgress(input, existing);
      const decision = decideCompletion(input, existing, thresholdPct);
      const pct = progressPct(merged.positionSec, merged.durationSec);

      await repo.upsertEpisode(input.userId, input.animeId, {
        episodeId: input.episodeId,
        episodeNumber: input.episodeNumber,
        title: input.title ?? null,
        poster: input.poster ?? null,
        category: "sub",
        server: "",
        positionSec: merged.positionSec,
        durationSec: merged.durationSec,
        progressPct: pct,
        completed: decision.completed,
        completedAt: decision.newlyCompleted ? new Date(now()) : existingRow?.completedAt ?? null,
        completionEventId: decision.completionEventId,
        lastWatchedAt: new Date(merged.watchedAt),
      });

      await repo.upsertHistory(input.userId, input.animeId, {
        title: input.title ?? "",
        poster: input.poster ?? null,
        episodeId: input.episodeId,
        episodeNumber: input.episodeNumber,
        category: "sub",
        server: "",
        seconds: merged.positionSec,
        duration: merged.durationSec,
      });

      return {
        accepted: true,
        completed: decision.completed,
        newlyCompleted: decision.newlyCompleted,
        progressPct: pct,
        completionEventId: decision.completionEventId,
        animeId: input.animeId,
        episodeId: input.episodeId,
      };
    },

    async markWatched(userId, animeId, episode) {
      const existingRow = await repo.findEpisode(userId, episode.episodeId);
      const existing = toExisting(existingRow);
      // Manual mark always completes, never un-completes.
      const completionEventId =
        existing?.completionEventId ?? `${userId}:${episode.episodeId}:manual`;
      const newlyCompleted = !existing?.completed;

      await repo.upsertEpisode(userId, animeId, {
        episodeId: episode.episodeId,
        episodeNumber: episode.episodeNumber,
        title: episode.title ?? null,
        poster: episode.poster ?? null,
        category: "sub",
        server: "",
        positionSec: existingRow?.positionSec ?? 0,
        durationSec: existingRow?.durationSec ?? 0,
        progressPct: existingRow?.progressPct ?? 0,
        completed: true,
        completedAt: newlyCompleted ? new Date(now()) : existingRow?.completedAt ?? null,
        completionEventId,
        lastWatchedAt: new Date(now()),
      });

      return {
        accepted: true,
        completed: true,
        newlyCompleted,
        progressPct: existingRow?.progressPct ?? 0,
        completionEventId,
        animeId,
        episodeId: episode.episodeId,
      };
    },

    async getResume(userId, episodeId) {
      const row = await repo.findEpisode(userId, episodeId);
      return { positionSec: row?.positionSec ?? 0, durationSec: row?.durationSec ?? 0 };
    },
  };
}
