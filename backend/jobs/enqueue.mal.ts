/**
 * MyAnimeList sync-job enqueue helpers. Parallel to jobs/enqueue.ts but stamped
 * with `provider: "MYANIMELIST"` and keyed on the MAL mapping, so the two
 * providers queue and drain independently.
 */

import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../repositories/mal.mapping.repo";

export interface CompletionSyncInput {
  userId: string;
  animeId: string;
  episodeNumber: number;
  completionEventId: string | null;
}

/**
 * Enqueue an UPDATE_PROGRESS job for a newly-completed episode. Returns the job
 * id (existing or new) or null when the title has no verified MAL mapping.
 */
export async function enqueueMalCompletionSync(db: PrismaClient, input: CompletionSyncInput): Promise<string | null> {
  const mapping = await findVerifiedMapping(db, input.animeId);
  if (!mapping || mapping.malId === null) return null;

  const key = `${input.userId}:MYANIMELIST:${mapping.malId}:UPDATE_PROGRESS:${
    input.completionEventId ?? `${input.animeId}:${input.episodeNumber}`
  }`;

  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: key }, select: { id: true } });
  if (existing) return existing.id;

  const job = await db.syncJob.create({
    data: {
      userId: input.userId,
      provider: "MYANIMELIST",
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
 * Enqueue a full sync (manual "Sync now") for MAL. One pending FULL_SYNC per user.
 */
export async function enqueueMalFullSync(db: PrismaClient, userId: string): Promise<string> {
  const key = `${userId}:MYANIMELIST:FULL_SYNC`;
  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: key }, select: { id: true, status: true } });
  if (existing && existing.status !== "COMPLETED" && existing.status !== "PERMANENTLY_FAILED") {
    return existing.id;
  }
  if (existing) {
    await db.syncJob.update({
      where: { idempotencyKey: key },
      data: { status: "PENDING", attempts: 0, nextRetryAt: null, lastError: null, completedAt: null },
    });
    return existing.id;
  }
  const job = await db.syncJob.create({
    data: { userId, provider: "MYANIMELIST", operation: "FULL_SYNC", idempotencyKey: key, status: "PENDING" },
    select: { id: true },
  });
  return job.id;
}
