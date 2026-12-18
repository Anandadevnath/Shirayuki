/**
 * Durable sync-job queue — atomic claiming with correct NULL-lease semantics.
 *
 * ── The bug this exists to prevent ─────────────────────────────────────────
 * The naive claim `WHERE status='pending' AND leaseExpiresAt < now` is WRONG: a
 * fresh pending job has `leaseExpiresAt = NULL`, and `NULL < now` is NULL
 * (falsy), so brand-new jobs would never be claimed. Every predicate below is
 * written to make a NULL lease explicitly claimable.
 *
 * ── Concurrency model ──────────────────────────────────────────────────────
 * Two workers must never process the same job. The arbiter is the affected-row
 * count of a single atomic `claimOne` update: the loser sees 0 rows and skips.
 * `leaseOwner` is a per-worker identity; after winning, the worker re-reads
 * `WHERE id=? AND leaseOwner=<me>` to confirm ownership before external I/O.
 *
 * This module is storage-agnostic: it takes a {@link JobStore} so the logic is
 * unit-testable under `node --test` with a fake clock, while the Prisma-backed
 * store (§jobs/sync-queue.prisma.ts) implements the same interface with real
 * `updateMany` claims.
 *
 * Leaf module: no imports — safe to import from `node --test`.
 */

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
  leaseExpiresAt: number | null; // epoch ms
  nextRetryAt: number | null; // epoch ms
}

export interface JobStore {
  /** Jobs in a claimable state, oldest first, limited. */
  findClaimable(now: number, limit: number): Promise<ClaimableJob[]>;
  /**
   * Atomically claim ONE job iff it is still claimable at `now`. Returns true
   * iff this caller won (exactly one of two concurrent callers can). Must set
   * status='processing', leaseOwner=owner, leaseExpiresAt=now+leaseMs and
   * increment attempts in the SAME statement.
   */
  claimOne(job: ClaimableJob, owner: string, now: number, leaseMs: number): Promise<boolean>;
  /** Re-read a job only if still owned by `owner` (ownership confirmation). */
  findOwned(jobId: string, owner: string): Promise<ClaimableJob | null>;
  /** Mark success: status='completed', completedAt=now, clear lease. */
  complete(jobId: string, owner: string, now: number): Promise<boolean>;
  /** Mark failure: retry_scheduled (with nextRetryAt) or permanently_failed. */
  fail(
    jobId: string,
    owner: string,
    now: number,
    nextRetryAt: number | null,
    error: string,
  ): Promise<boolean>;
  /** Abandoned processing leases → pending (bounded by attempts cap). */
  reclaimExpired(now: number, maxAttempts: number, limit: number): Promise<number>;
}

/** Claimability predicate — the ONE place NULL-lease semantics are encoded. */
export function isClaimable(job: ClaimableJob, now: number): boolean {
  // A live lease held by someone else is not claimable.
  if (job.leaseExpiresAt !== null && job.leaseExpiresAt > now) return false;

  switch (job.status) {
    case "pending":
      // Fresh (NULL lease) OR abandoned lease (expired).
      return true;
    case "retry_scheduled":
      // Only once the backoff has elapsed.
      return job.nextRetryAt === null || job.nextRetryAt <= now;
    case "processing":
      // Abandoned lease recovery: a worker died mid-job. The lease check above
      // already proved it expired (or was NULL, which is also recoverable).
      return true;
    default:
      return false;
  }
}

/** Exponential backoff with jitter (deterministic given a rand source). */
export function backoffMs(
  attempts: number,
  base: number = SYNC.BASE_BACKOFF_MS,
  max: number = SYNC.MAX_BACKOFF_MS,
  rand: () => number = Math.random,
): number {
  const exp = Math.min(max, base * 2 ** Math.max(0, attempts - 1));
  // Full jitter: uniform in [0, exp]. Keeps retries from synchronizing.
  return Math.floor(rand() * exp);
}

export interface DrainResult {
  claimed: number;
  completed: number;
  failed: number;
  reclaimed: number;
}

export interface JobProcessor {
  /** Perform the job's external work. Throw to signal a retryable failure. */
  process(job: ClaimableJob): Promise<void>;
}

export interface DrainOptions {
  owner: string;
  now: () => number;
  batchSize?: number;
  maxAttempts?: number;
  leaseMs?: number;
  rand?: () => number;
  /** Injected clock-independent sleep is unnecessary: backoff is computed only. */
}

/**
 * Claim and process up to `batchSize` jobs. Never processes a job it didn't win.
 * One job's failure never aborts the drain.
 */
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

  // Abandoned-lease recovery first, so a crashed worker's jobs come back.
  result.reclaimed = await store.reclaimExpired(now, maxAttempts, SYNC.SWEEP_LIMIT);

  const due = await store.findClaimable(now, batchSize);
  for (const job of due) {
    const won = await store.claimOne(job, opts.owner, now, leaseMs);
    if (!won) continue; // another worker won the race
    result.claimed += 1;

    // Ownership confirmation before external I/O.
    const owned = await store.findOwned(job.id, opts.owner);
    if (!owned) continue;

    try {
      await processor.process(owned);
      await store.complete(owned.id, opts.owner, now);
      result.completed += 1;
    } catch (err) {
      const attempts = owned.attempts + 1; // claimOne already incremented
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
