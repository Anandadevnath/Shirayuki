/**
 * Drain entrypoint (§9). Binds the generic queue to the Prisma store and a
 * PROVIDER-DISPATCHING processor (AniList or MyAnimeList per job). Used by BOTH
 * the in-request fire-and-forget drain and the CRON_SECRET-guarded cron route.
 * The standalone worker (worker.mjs) uses the same `drainSyncJobs`.
 */

import type { PrismaClient } from "@/lib/db";
import { drainJobs, type DrainResult, type ClaimableJob, type JobProcessor } from "./sync-queue.ts";
import { createPrismaJobStore } from "./sync-queue.prisma.ts";
import { createAniListSyncProcessor } from "../modules/integrations/anilist/anilist.sync.ts";
import { createMalSyncProcessor } from "../modules/integrations/myanimelist/mal.sync.ts";
import { getCapabilities } from "../config/capabilities.ts";
import { randomUUID } from "node:crypto";

/** In-flight guard so overlapping in-request drains don't pile up per instance. */
let inRequestDraining = false;

/**
 * Fire-and-forget drain used after a completion event. Never throws; silently
 * no-ops when the DB (or every tracker) is unconfigured or a drain is already
 * running on this instance (the cron/next drain will pick the jobs up).
 */
export async function drainSyncJobsInBackground(db: PrismaClient): Promise<void> {
  if (inRequestDraining) return;
  const caps = getCapabilities();
  const anyTracker = caps.anilistOAuth || caps.malOAuth;
  if (!caps.database || !anyTracker || !caps.tokenEncryption) return;
  inRequestDraining = true;
  try {
    await drainSyncJobs(db, { owner: `inline:${randomUUID()}`, batchSize: 3 });
  } catch {
    /* durable queue: the next drain retries */
  } finally {
    inRequestDraining = false;
  }
}

export interface DrainOpts {
  owner: string;
  batchSize?: number;
  now?: () => number;
}

/**
 * Provider-dispatching processor. Each SyncJob carries a `provider`, so the
 * right client handles it; an unknown/absent provider fails the job rather than
 * silently marking it done.
 */
function createDispatchingProcessor(db: PrismaClient): JobProcessor {
  const anilist = createAniListSyncProcessor(db);
  const mal = createMalSyncProcessor(db);
  return {
    async process(job: ClaimableJob): Promise<void> {
      const row = await db.syncJob.findUnique({ where: { id: job.id }, select: { provider: true } });
      if (row?.provider === "MYANIMELIST") return mal.process(job);
      return anilist.process(job); // ANILIST + any legacy rows
    },
  };
}

/** The full drain: abandoned-lease sweep + claim + process. */
export async function drainSyncJobs(db: PrismaClient, opts: DrainOpts): Promise<DrainResult> {
  return drainJobs(createPrismaJobStore(db), createDispatchingProcessor(db), {
    owner: opts.owner,
    now: opts.now ?? Date.now,
    batchSize: opts.batchSize,
  });
}
