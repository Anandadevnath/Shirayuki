import type { PrismaClient } from "@/lib/db";
import { drainJobs, type DrainResult, type ClaimableJob, type JobProcessor } from "./sync-queue.ts";
import { createPrismaJobStore } from "./sync-queue.prisma.ts";
import { createAniListSyncProcessor } from "../modules/integrations/anilist/anilist.sync.ts";
import { createMalSyncProcessor } from "../modules/integrations/myanimelist/mal.sync.ts";
import { getCapabilities } from "../config/capabilities.ts";
import { randomUUID } from "node:crypto";

let inRequestDraining = false;

export async function drainSyncJobsInBackground(db: PrismaClient): Promise<void> {
  if (inRequestDraining) return;
  const caps = getCapabilities();
  const anyTracker = caps.anilistOAuth || caps.malOAuth;
  if (!caps.database || !anyTracker || !caps.tokenEncryption) return;
  inRequestDraining = true;
  try {
    await drainSyncJobs(db, { owner: `inline:${randomUUID()}`, batchSize: 3 });
  } catch {
  } finally {
    inRequestDraining = false;
  }
}

interface DrainOpts {
  owner: string;
  batchSize?: number;
  now?: () => number;
}

function createDispatchingProcessor(db: PrismaClient): JobProcessor {
  const anilist = createAniListSyncProcessor(db);
  const mal = createMalSyncProcessor(db);
  return {
    async process(job: ClaimableJob): Promise<void> {
      const row = await db.syncJob.findUnique({ where: { id: job.id }, select: { provider: true } });
      if (row?.provider === "MYANIMELIST") return mal.process(job);
      return anilist.process(job);
    },
  };
}

export async function drainSyncJobs(db: PrismaClient, opts: DrainOpts): Promise<DrainResult> {
  return drainJobs(createPrismaJobStore(db), createDispatchingProcessor(db), {
    owner: opts.owner,
    now: opts.now ?? Date.now,
    batchSize: opts.batchSize,
  });
}
