import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../repositories/mapping.repo";

interface CompletionSyncInput {
  userId: string;
  animeId: string;
  episodeNumber: number;
  completionEventId: string | null;
}

export async function enqueueCompletionSync(db: PrismaClient, input: CompletionSyncInput): Promise<string | null> {
  const mapping = await findVerifiedMapping(db, input.animeId);
  if (!mapping) return null;

  const key = `${input.userId}:ANILIST:${mapping.anilistId}:UPDATE_PROGRESS:${
    input.completionEventId ?? `${input.animeId}:${input.episodeNumber}`
  }`;

  const existing = await db.syncJob.findUnique({ where: { idempotencyKey: key }, select: { id: true, status: true } });
  if (existing) {
    const finished = existing.status === "COMPLETED" || existing.status === "PERMANENTLY_FAILED";
    if (input.completionEventId === null && finished) {
      await db.syncJob.update({
        where: { idempotencyKey: key },
        data: { status: "PENDING", attempts: 0, nextRetryAt: null, lastError: null, completedAt: null },
      });
    }
    return existing.id;
  }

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

export async function enqueueFullSync(db: PrismaClient, userId: string): Promise<string> {
  const key = `${userId}:ANILIST:FULL_SYNC`;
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
    data: { userId, provider: "ANILIST", operation: "FULL_SYNC", idempotencyKey: key, status: "PENDING" },
    select: { id: true },
  });
  return job.id;
}
