import { SYNC } from "../config/constants.ts";

export type SyncJobStatus =
  | "pending"
  | "processing"
  | "retry_scheduled"
  | "completed"
  | "permanently_failed";

export interface ClaimableJob {
  id: string;
  status: SyncJobStatus;
  attempts: number;
  leaseOwner: string | null;
  leaseExpiresAt: number | null;
  nextRetryAt: number | null;
}

export interface JobStore {
  findClaimable(now: number, limit: number): Promise<ClaimableJob[]>;
  claimOne(job: ClaimableJob, owner: string, now: number, leaseMs: number): Promise<boolean>;
  findOwned(jobId: string, owner: string): Promise<ClaimableJob | null>;
  complete(jobId: string, owner: string, now: number): Promise<boolean>;
  fail(
    jobId: string,
    owner: string,
    now: number,
    nextRetryAt: number | null,
    error: string,
  ): Promise<boolean>;
  reclaimExpired(now: number, maxAttempts: number, limit: number): Promise<number>;
}

export function isClaimable(job: ClaimableJob, now: number): boolean {
  if (job.leaseExpiresAt !== null && job.leaseExpiresAt > now) return false;

  switch (job.status) {
    case "pending":
      return true;
    case "retry_scheduled":
      return job.nextRetryAt === null || job.nextRetryAt <= now;
    case "processing":
      return true;
    default:
      return false;
  }
}

export function backoffMs(
  attempts: number,
  base: number = SYNC.BASE_BACKOFF_MS,
  max: number = SYNC.MAX_BACKOFF_MS,
  rand: () => number = Math.random,
): number {
  const exp = Math.min(max, base * 2 ** Math.max(0, attempts - 1));
  return Math.floor(rand() * exp);
}

export interface DrainResult {
  claimed: number;
  completed: number;
  failed: number;
  reclaimed: number;
}

export interface JobProcessor {
  process(job: ClaimableJob): Promise<void>;
}

interface DrainOptions {
  owner: string;
  now: () => number;
  batchSize?: number;
  maxAttempts?: number;
  leaseMs?: number;
  rand?: () => number;
}

export async function drainJobs(
  store: JobStore,
  processor: JobProcessor,
  opts: DrainOptions,
): Promise<DrainResult> {
  const now = opts.now();
  const batchSize = opts.batchSize ?? SYNC.DRAIN_BATCH;
  const maxAttempts = opts.maxAttempts ?? SYNC.MAX_ATTEMPTS;
  const leaseMs = opts.leaseMs ?? SYNC.LEASE_MS;
  const rand = opts.rand ?? Math.random;

  const result: DrainResult = { claimed: 0, completed: 0, failed: 0, reclaimed: 0 };

  result.reclaimed = await store.reclaimExpired(now, maxAttempts, SYNC.SWEEP_LIMIT);

  const due = await store.findClaimable(now, batchSize);
  for (const job of due) {
    const won = await store.claimOne(job, opts.owner, now, leaseMs);
    if (!won) continue;
    result.claimed += 1;

    const owned = await store.findOwned(job.id, opts.owner);
    if (!owned) continue;

    try {
      await processor.process(owned);
      await store.complete(owned.id, opts.owner, now);
      result.completed += 1;
    } catch (err) {
      const attempts = owned.attempts + 1;
      const message = err instanceof Error ? err.message : String(err);
      if (attempts >= maxAttempts) {
        await store.fail(owned.id, opts.owner, now, null, message);
      } else {
        const nextRetryAt = now + backoffMs(attempts, SYNC.BASE_BACKOFF_MS, SYNC.MAX_BACKOFF_MS, rand);
        await store.fail(owned.id, opts.owner, now, nextRetryAt, message);
      }
      result.failed += 1;
    }
  }

  return result;
}
