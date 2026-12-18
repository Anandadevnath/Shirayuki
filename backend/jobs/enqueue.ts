/**
 * Sync-job enqueue helpers (§9). Enqueue is idempotent: the unique
 * `idempotencyKey` makes re-enqueueing a completed operation a no-op.
 *
 * The in-request drain after a completion event uses {@link enqueueCompletionSync}
 * then a fire-and-forget {@link drainSyncJobs}; playback never awaits either.
 */

import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../repositories/mapping.repo";

export interface CompletionSyncInput {
  userId: string;
  animeId: string;
  episodeNumber: number;
  completionEventId: string | null;
}

/**
 * Enqueue an UPDATE_PROGRESS job for a newly-completed episode. Returns the job
 * id (existing or new) or null when the title has no verified AniList mapping (we
 * can't push progress for an unmapped title — it stays local until confirmed).
 */
export async function enqueueCompletionSync(db: PrismaClient, input: CompletionSyncInput): Promise<string | null> {
  const mapping = await findVerifiedMapping(db, input.animeId);
  if (!mapping) return null; // no AniList target yet — nothing to sync

  const key = `${input.userId}:ANILIST:${mapping.anilistId}:UPDATE_PROGRESS:${
    input.completionEventId ?? `${input.animeId}:${input.episodeNumber}`
  }`;

  // upsert on the unique idempotencyKey: a duplicate completion is a no-op and
  // never resets an in-flight/completed job back to pending.
  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: key }, select: { id: true } });
  if (existing) return existing.id;

  const job = await db.syncJob.create({
    data: {
      userId: input.userId,
      provider: "ANILIST",
      mappingId: mapping.id,
      operation: "UPDATE_PROGRESS",
      idempotencyKey: key,
      progressSnapshot: { episodeNumber: input.episodeNumber, completionEventId: input.completionEventId },
      status: "PENDING",
    },
    select: { id: true },
  });
  return job.id;
}

/**
 * Enqueue a full/status sync (manual "Sync now"). One pending FULL_SYNC per user
 * is enough; re-requesting while one is pending returns the same job.
 */
export async function enqueueFullSync(db: PrismaClient, userId: string): Promise<string> {
  const key = `${userId}:ANILIST:FULL_SYNC`;
  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: key }, select: { id: true, status: true } });
  if (existing && existing.status !== "COMPLETED" && existing.status !== "PERMANENTLY_FAILED") {
    return existing.id;
  }
  if (existing) {
    // Re-open a finished full-sync for a fresh run (manual retry).
    await db.syncJob.update({
      where: { idempotencyKey: key },
      data: { status: "PENDING", attempts: 0, nextRetryAt: null, lastError: null, completedAt: null },
    });
    return existing.id;
  }
  const job = await db.syncJob.create({
    data: { userId, provider: "ANILIST", operation: "FULL_SYNC", idempotencyKey: key, status: "PENDING" },
    select: { id: true },
  });
  return job.id;
}
