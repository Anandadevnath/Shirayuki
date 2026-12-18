/**
 * AniList sync service. Turns a claimed SyncJob into an AniList GraphQL call.
 *
 * Rules: read the verified mapping, push ONLY status + progress, never
 * downgrade a terminal status automatically, never report success unless
 * AniList confirms it (the client throws on a GraphQL error), and never touch
 * score/notes/private flags.
 */

import type { PrismaClient } from "@/lib/db";
import type { ClaimableJob, JobProcessor } from "../../../jobs/sync-queue.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { saveListEntry, AniListApiError, classifyAniListStatus } from "./anilist.client.ts";
import { getValidAccessToken, readAniListOAuthConfig } from "./anilist.oauth.ts";
import { resolveForBookmark } from "./anilist.bookmark.ts";
import { shouldApplyAutoStatus, buildProgressSnapshot, type AppStatus, type AniListStatus } from "./anilist.status.ts";

export class SyncError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "SyncError";
    this.retryable = retryable;
  }
}

/** Build the processor that drains the queue, bound to the DB + AniList config. */
export function createAniListSyncProcessor(db: PrismaClient): JobProcessor {
  return {
    async process(job: ClaimableJob): Promise<void> {
      const config = readAniListOAuthConfig();
      if (!config) throw new SyncError("AniList is not configured.", false);

      const jobRow = await db.syncJob.findUnique({
        where: { id: job.id },
        select: { id: true, userId: true, operation: true, mappingId: true, progressSnapshot: true },
      });
      if (!jobRow) return;

      const trackerRepo = createTrackerRepo(db);
      const connection = await trackerRepo.find(jobRow.userId, "ANILIST");
      if (!connection || connection.revoked) {
        throw new SyncError("No active AniList connection.", false);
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
        await trackerRepo.touchLastSync(jobRow.userId, "ANILIST");
        await recordEvent(db, jobRow.userId, jobRow.id, jobRow.operation, true, null);
      } catch (err) {
        const retryable =
          err instanceof AniListApiError
            ? classifyAniListStatus(err.status) !== "not_found"
            : err instanceof SyncError
              ? err.retryable
              : true;
        await recordEvent(db, jobRow.userId, jobRow.id, jobRow.operation, false, err instanceof Error ? err.message : "sync failed");
        throw new SyncError(err instanceof Error ? err.message : "sync failed", retryable);
      }
    },
  };
}

/** Push one title's status + progress to AniList. */
async function runProgressSync(db: PrismaClient, accessToken: string, mappingId: string, userId: string): Promise<void> {
  const mapping = await db.animeMapping.findUnique({
    where: { id: mappingId },
    select: { anilistId: true, providerId: true, status: true },
  });
  if (!mapping || mapping.status !== "VERIFIED" || mapping.anilistId === null) {
    throw new SyncError("Mapping is not verified.", false);
  }

  const entry = await db.watchlistEntry.findUnique({
    where: { userId_animeId: { userId, animeId: mapping.providerId } },
    select: { status: true, statusSource: true, watchedEpisodes: true },
  });
  if (!entry) return;

  const desired = buildProgressSnapshot(entry.status as AppStatus, entry.watchedEpisodes);

  // Terminal-status protection requires AniList's current value; we fetch it so
  // an automatic "CURRENT" never overwrites a user's COMPLETED/DROPPED/PAUSED.
  if (entry.statusSource !== "MANUAL") {
    const current = await getCurrentStatus(accessToken, mapping.anilistId);
    if (!shouldApplyAutoStatus(current, desired.status, false)) return;
  }

  await saveListEntry({
    accessToken,
    mediaId: mapping.anilistId,
    status: desired.status,
    progress: desired.progress,
  });
}

/** Best-effort read of the current AniList status for a media id. */
async function getCurrentStatus(accessToken: string, mediaId: number): Promise<AniListStatus | null> {
  try {
    const { getListEntry } = await import("./anilist.client.ts");
    const entry = await getListEntry(accessToken, mediaId);
    return entry ? (entry.status as AniListStatus) : null;
  } catch {
    return null;
  }
}

/**
 * Push every watchlist entry that has a verified mapping. Bounded concurrency.
 * Bounded per invocation: jobs re-enqueue, so a huge list is spread across
 * drains rather than one unbounded pass.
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
    where: { providerId: { in: entries.map((e) => e.animeId) }, status: "VERIFIED", provider: "ANILIST" },
    select: { providerId: true, anilistId: true },
  });

  // Sweep: bookmarked titles that have no verified mapping yet (e.g. bookmarked
  // before AniList was connected) get resolved now, so "Sync now" picks them up
  // instead of silently skipping them.
  const mappedIds = new Set(mappings.map((m) => m.providerId));
  const unmapped = entries.filter((e) => !mappedIds.has(e.animeId)).slice(0, FULL_SYNC_MAX);
  if (unmapped.length > 0) {
    await Promise.all(
      unmapped.map((e) =>
        resolveForBookmark(db, { animeId: e.animeId, title: e.title, type: e.type }).catch(() => {}),
      ),
    );
    mappings = await db.animeMapping.findMany({
      where: { providerId: { in: entries.map((e) => e.animeId) }, status: "VERIFIED", provider: "ANILIST" },
      select: { providerId: true, anilistId: true },
    });
  }

  const byProvider = new Map(mappings.map((m) => [m.providerId, m.anilistId]).filter(([, id]) => id !== null) as Array<[string, number]>);

  const CONCURRENCY = 3;
  const queue = entries.filter((e) => byProvider.has(e.animeId));
  for (let i = 0; i < queue.length; i += CONCURRENCY) {
    const batch = queue.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (entry) => {
        const anilistId = byProvider.get(entry.animeId)!;
        const desired = buildProgressSnapshot(entry.status as AppStatus, entry.watchedEpisodes);
        await saveListEntry({
          accessToken,
          mediaId: anilistId,
          status: desired.status,
          progress: desired.progress,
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
    data: { userId, provider: "ANILIST", jobId, operation, ok, detail: detail?.slice(0, 500) ?? null },
  });
}

export type { AniListStatus };
