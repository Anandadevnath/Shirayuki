/**
 * MyAnimeList sync service. Turns a claimed SyncJob into a MAL REST call.
 *
 * Rules mirror the AniList sync: read the verified mapping, push ONLY status +
 * watched-episode count, never downgrade a terminal status automatically, never
 * report success unless MAL confirms it (the client throws on a non-2xx), and
 * never touch score/dates/rewatch flags.
 */

import type { PrismaClient } from "@/lib/db";
import type { ClaimableJob, JobProcessor } from "../../../jobs/sync-queue.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { updateListStatus, getListStatus, MalApiError, classifyMalStatus } from "./mal.client.ts";
import { getValidAccessToken, readMalOAuthConfig } from "./mal.oauth.ts";
import { resolveForBookmark } from "./mal.bookmark.ts";
import { shouldApplyAutoMalStatus, buildMalProgressSnapshot, type AppStatus, type MalStatus } from "./mal.status.ts";

export class MalSyncError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "MalSyncError";
    this.retryable = retryable;
  }
}

/** Build the processor that drains the queue, bound to the DB + MAL config. */
export function createMalSyncProcessor(db: PrismaClient): JobProcessor {
  return {
    async process(job: ClaimableJob): Promise<void> {
      const config = readMalOAuthConfig();
      if (!config) throw new MalSyncError("MyAnimeList is not configured.", false);

      const jobRow = await db.syncJob.findUnique({
        where: { id: job.id },
        select: { id: true, userId: true, operation: true, mappingId: true, progressSnapshot: true },
      });
      if (!jobRow) return;

      const trackerRepo = createTrackerRepo(db);
      const connection = await trackerRepo.find(jobRow.userId, "MYANIMELIST");
      if (!connection || connection.revoked) {
        throw new MalSyncError("No active MyAnimeList connection.", false);
      }

      const accessToken = await getValidAccessToken(config, trackerRepo, connection);

      try {
        if (jobRow.operation === "FULL_SYNC") {
          await runFullSync(db, accessToken, jobRow.userId);
        } else if (jobRow.mappingId) {
          await runProgressSync(db, accessToken, jobRow.mappingId, jobRow.userId);
        } else {
          return;
        }
        await trackerRepo.touchLastSync(jobRow.userId, "MYANIMELIST");
        await recordEvent(db, jobRow.userId, jobRow.id, jobRow.operation, true, null);
      } catch (err) {
        const retryable =
          err instanceof MalApiError
            ? classifyMalStatus(err.status) !== "not_found"
            : err instanceof MalSyncError
              ? err.retryable
              : true;
        await recordEvent(db, jobRow.userId, jobRow.id, jobRow.operation, false, err instanceof Error ? err.message : "sync failed");
        throw new MalSyncError(err instanceof Error ? err.message : "sync failed", retryable);
      }
    },
  };
}

/** Push one title's status + progress to MAL. */
async function runProgressSync(db: PrismaClient, accessToken: string, mappingId: string, userId: string): Promise<void> {
  const mapping = await db.animeMapping.findUnique({
    where: { id: mappingId },
    select: { malId: true, providerId: true, status: true },
  });
  if (!mapping || mapping.status !== "VERIFIED" || mapping.malId === null) {
    throw new MalSyncError("Mapping is not verified.", false);
  }

  const entry = await db.watchlistEntry.findUnique({
    where: { userId_animeId: { userId, animeId: mapping.providerId } },
    select: { status: true, statusSource: true, watchedEpisodes: true },
  });
  if (!entry) return;

  const desired = buildMalProgressSnapshot(entry.status as AppStatus, entry.watchedEpisodes);

  // Terminal-status protection requires MAL's current value; fetch it so an
  // automatic "watching" never overwrites a user's completed/dropped/on_hold.
  if (entry.statusSource !== "MANUAL") {
    const current = await getCurrentStatus(accessToken, mapping.malId);
    if (!shouldApplyAutoMalStatus(current, desired.status, false)) return;
  }

  await updateListStatus({
    accessToken,
    animeId: mapping.malId,
    status: desired.status,
    numWatchedEpisodes: desired.numWatchedEpisodes,
  });
}

/** Best-effort read of the current MAL status for an anime id. */
async function getCurrentStatus(accessToken: string, animeId: number): Promise<MalStatus | null> {
  try {
    const entry = await getListStatus(accessToken, animeId);
    return entry ? (entry.status as MalStatus) : null;
  } catch {
    return null;
  }
}

/**
 * Push every watchlist entry that has a verified MAL mapping. Bounded per
 * invocation: jobs re-enqueue, so a huge list spreads across drains.
 */
const FULL_SYNC_MAX = 25;

async function runFullSync(db: PrismaClient, accessToken: string, userId: string): Promise<void> {
  const entries = await db.watchlistEntry.findMany({
    where: { userId },
    select: { animeId: true, title: true, type: true, status: true, statusSource: true, watchedEpisodes: true },
    take: FULL_SYNC_MAX,
    orderBy: { updatedAt: "desc" },
  });
  if (entries.length === 0) return;

  let mappings = await db.animeMapping.findMany({
    where: { providerId: { in: entries.map((e) => e.animeId) }, status: "VERIFIED", provider: "MYANIMELIST" },
    select: { providerId: true, malId: true },
  });

  // Sweep unmapped bookmarked titles so "Sync now" picks them up.
  const mappedIds = new Set(mappings.map((m) => m.providerId));
  const unmapped = entries.filter((e) => !mappedIds.has(e.animeId)).slice(0, FULL_SYNC_MAX);
  if (unmapped.length > 0) {
    await Promise.all(
      unmapped.map((e) =>
        resolveForBookmark(db, { animeId: e.animeId, title: e.title, type: e.type }).catch(() => {}),
      ),
    );
    mappings = await db.animeMapping.findMany({
      where: { providerId: { in: entries.map((e) => e.animeId) }, status: "VERIFIED", provider: "MYANIMELIST" },
      select: { providerId: true, malId: true },
    });
  }

  const byProvider = new Map(
    mappings.filter((m) => m.malId !== null).map((m) => [m.providerId, m.malId as number]),
  );

  const CONCURRENCY = 3;
  const queue = entries.filter((e) => byProvider.has(e.animeId));
  for (let i = 0; i < queue.length; i += CONCURRENCY) {
    const batch = queue.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (entry) => {
        const malId = byProvider.get(entry.animeId)!;
        const desired = buildMalProgressSnapshot(entry.status as AppStatus, entry.watchedEpisodes);
        await updateListStatus({
          accessToken,
          animeId: malId,
          status: desired.status,
          numWatchedEpisodes: desired.numWatchedEpisodes,
        });
      }),
    );
  }
}

async function recordEvent(
  db: PrismaClient,
  userId: string,
  jobId: string,
  operation: string,
  ok: boolean,
  detail: string | null,
): Promise<void> {
  await db.syncEvent.create({
    data: { userId, provider: "MYANIMELIST", jobId, operation, ok, detail: detail?.slice(0, 500) ?? null },
  });
}

export type { MalStatus };
