/**
 * Pure completion + progress-reconciliation rules for watch tracking (§5).
 *
 * Kept provider-free and DB-free so the tricky parts — the completion threshold,
 * the monotonic "never move progress backwards" guard, and rewatch-safe
 * idempotency — are unit-tested directly, and the Prisma service is a thin shell
 * around them.
 *
 * Leaf module: imports only config constants — safe under `node --test`.
 */

import { TRACKING } from "../../config/constants.ts";

export interface ProgressInput {
  userId: string;
  animeId: string;
  episodeId: string; // opaque provider id — NEVER parsed
  episodeNumber: number;
  title?: string | null;
  poster?: string | null;
  positionSec: number;
  durationSec: number;
  /** Client wall-clock ms of the write; used for staleness, not ordering authority. */
  updatedAt?: number;
  /** Optional client-supplied dedup id for the completion event. */
  completionEventId?: string | null;
}

export interface ExistingProgress {
  positionSec: number;
  durationSec: number;
  completed: boolean;
  lastWatchedAt: number; // epoch ms
  updatedAt: number; // epoch ms
  completionEventId: string | null;
}

/** Duration is only "reliable" when it looks like a real episode, not a trailer. */
export function isReliableDuration(durationSec: number): boolean {
  // Below 60s is a preview/clip/special; completion math on it is meaningless.
  return Number.isFinite(durationSec) && durationSec >= 60;
}

export function progressPct(positionSec: number, durationSec: number): number {
  if (!isReliableDuration(durationSec)) return 0;
  const pct = (positionSec / durationSec) * 100;
  return Math.max(0, Math.min(100, pct));
}

/**
 * Deterministic completion-event id. Rewatching the SAME episode at the same
 * whole-second position yields the SAME id → the DB's unique constraint makes a
 * replay a no-op (no double-count). A genuinely new completion at a meaningfully
 * different position or episode produces a new id.
 */
export function completionEventIdFor(
  userId: string,
  episodeId: string,
  positionBucket: number,
): string {
  return `${userId}:${episodeId}:${positionBucket}`;
}

export function positionBucket(positionSec: number): number {
  return Math.floor(Math.max(0, positionSec));
}

export interface CompletionDecision {
  /** Should EpisodeProgress.completed be set true by this write? */
  completed: boolean;
  /** True when this write is the one that flipped completed false→true. */
  newlyCompleted: boolean;
  completionEventId: string | null;
  pct: number;
}

/**
 * Decide completion for a progress write.
 * @param thresholdPct user's completion threshold (default 80).
 *
 * Rules:
 *  · duration must be reliable (else never auto-complete),
 *  · pct >= threshold completes,
 *  · an already-completed episode stays completed (monotonic).
 */
export function decideCompletion(
  input: ProgressInput,
  existing: ExistingProgress | null,
  thresholdPct: number = TRACKING.DEFAULT_COMPLETION_THRESHOLD,
): CompletionDecision {
  const pct = progressPct(input.positionSec, input.durationSec);

  if (existing?.completed) {
    return {
      completed: true,
      newlyCompleted: false,
      completionEventId: existing.completionEventId,
      pct,
    };
  }

  const reliable = isReliableDuration(input.durationSec);
  const reached = reliable && pct >= thresholdPct;

  if (!reached) {
    // Not complete. If the client handed us an id, keep it as the observed event
    // only when it actually completed; otherwise null.
    return { completed: false, newlyCompleted: false, completionEventId: null, pct };
  }

  const id =
    input.completionEventId && input.completionEventId.length > 0
      ? input.completionEventId
      : completionEventIdFor(input.userId, input.episodeId, positionBucket(input.positionSec));

  return { completed: true, newlyCompleted: true, completionEventId: id, pct };
}

/**
 * Monotonic reconciliation: should this write be accepted over what's stored?
 *
 * We accept a write when it moves progress FORWARD, or when it is a newer write
 * that completes the episode. We reject only writes that would move progress
 * meaningfully BACKWARDS with no newer timestamp — those are stale 5s-interval
 * writes arriving out of order (e.g. a paused tab flushing after a seek).
 */
export function shouldAcceptProgress(
  incoming: Pick<ProgressInput, "positionSec" | "updatedAt">,
  existing: ExistingProgress | null,
  /** Allowed backwards tolerance in seconds for jitter/seek granularity. */
  toleranceSec = 2,
): boolean {
  if (!existing) return true;
  const incomingAt = incoming.updatedAt ?? 0;
  // A newer write always wins (the user re-watched / seeked back deliberately).
  if (incomingAt > existing.updatedAt) return true;
  // Same-or-older write: only forward motion is allowed.
  return incoming.positionSec >= existing.positionSec - toleranceSec;
}

/** Merge fields for an upsert, choosing the winning position/duration. */
export function mergeProgress(
  input: ProgressInput,
  existing: ExistingProgress | null,
): { positionSec: number; durationSec: number; watchedAt: number } {
  const watchedAt = input.updatedAt ?? Date.now();
  if (!existing) {
    return { positionSec: input.positionSec, durationSec: input.durationSec, watchedAt };
  }
  const accept = shouldAcceptProgress(input, existing);
  return accept
    ? {
        positionSec: input.positionSec,
        // Keep a reliable duration if the new one is unreliable (0/clip).
        durationSec: isReliableDuration(input.durationSec)
          ? input.durationSec
          : existing.durationSec,
        watchedAt,
      }
    : { positionSec: existing.positionSec, durationSec: existing.durationSec, watchedAt: existing.lastWatchedAt };
}
