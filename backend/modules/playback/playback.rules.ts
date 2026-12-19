import { TRACKING } from "../../config/constants.ts";

export interface ProgressInput {
  userId: string;
  animeId: string;
  episodeId: string;
  episodeNumber: number;
  title?: string | null;
  poster?: string | null;
  positionSec: number;
  durationSec: number;
  updatedAt?: number;
  completionEventId?: string | null;
}

export interface ExistingProgress {
  positionSec: number;
  durationSec: number;
  completed: boolean;
  lastWatchedAt: number;
  updatedAt: number;
  completionEventId: string | null;
}

export function isReliableDuration(durationSec: number): boolean {
  return Number.isFinite(durationSec) && durationSec >= 60;
}

export function progressPct(positionSec: number, durationSec: number): number {
  if (!isReliableDuration(durationSec)) return 0;
  const pct = (positionSec / durationSec) * 100;
  return Math.max(0, Math.min(100, pct));
}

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

interface CompletionDecision {
  completed: boolean;
  newlyCompleted: boolean;
  completionEventId: string | null;
  pct: number;
}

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
    return { completed: false, newlyCompleted: false, completionEventId: null, pct };
  }

  const id =
    input.completionEventId && input.completionEventId.length > 0
      ? input.completionEventId
      : completionEventIdFor(input.userId, input.episodeId, positionBucket(input.positionSec));

  return { completed: true, newlyCompleted: true, completionEventId: id, pct };
}

export function shouldAcceptProgress(
  incoming: Pick<ProgressInput, "positionSec" | "updatedAt">,
  existing: ExistingProgress | null,
  toleranceSec = 2,
): boolean {
  if (!existing) return true;
  const incomingAt = incoming.updatedAt ?? 0;
  if (incomingAt > existing.updatedAt) return true;
  return incoming.positionSec >= existing.positionSec - toleranceSec;
}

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
        durationSec: isReliableDuration(input.durationSec)
          ? input.durationSec
          : existing.durationSec,
        watchedAt,
      }
    : { positionSec: existing.positionSec, durationSec: existing.durationSec, watchedAt: existing.lastWatchedAt };
}
