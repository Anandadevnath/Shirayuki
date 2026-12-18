/**
 * Prisma-backed {@link JobStore} for the sync queue. Implements the atomic
 * claim with explicit NULL-lease handling (see sync-queue.ts for why).
 *
 * Every multi-row mutation is one statement (or a transaction) so two workers
 * can never both win the same job.
 */

import type { PrismaClient } from "@/lib/db";
import type { ClaimableJob, JobStore, SyncJobStatus } from "./sync-queue.ts";

export function createPrismaJobStore(db: PrismaClient): JobStore {
  return {
    async findClaimable(now, limit) {
      const rows = await db.syncJob.findMany({
        where: {
          OR: [
            // New (NULL lease) or abandoned pending.
            { status: "PENDING", OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: new Date(now) } }] },
            // Retry due.
            {
              status: "RETRY_SCHEDULED",
              nextRetryAt: { lte: new Date(now) },
              OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: new Date(now) } }],
            },
            // Abandoned processing lease (worker died).
            { status: "PROCESSING", leaseExpiresAt: { lt: new Date(now) } },
          ],
        },
        orderBy: { createdAt: "asc" },
        take: limit,
        select: {
          id: true, status: true, attempts: true, leaseOwner: true,
          leaseExpiresAt: true, nextRetryAt: true,
        },
      });
      return rows.map(toClaimable);
    },

    async claimOne(job, owner, now, leaseMs) {
      // The predicate MUST re-check claimability so a stale id can't be stolen.
      const res = await db.syncJob.updateMany({
        where: {
          id: job.id,
          OR: [
            { status: "PENDING" },
            { status: "RETRY_SCHEDULED", nextRetryAt: { lte: new Date(now) } },
            { status: "PROCESSING" },
          ],
          AND: [{ OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: new Date(now) } }] }],
        },
        data: {
          status: "PROCESSING",
          leaseOwner: owner,
          leaseExpiresAt: new Date(now + leaseMs),
          attempts: { increment: 1 },
        },
      });
      return res.count === 1;
    },

    async findOwned(jobId, owner) {
      const row = await db.syncJob.findFirst({
        where: { id: jobId, leaseOwner: owner },
        select: { id: true, status: true, attempts: true, leaseOwner: true, leaseExpiresAt: true, nextRetryAt: true },
      });
      return row ? toClaimable(row) : null;
    },

    async complete(jobId, owner, now) {
      const res = await db.syncJob.updateMany({
        where: { id: jobId, leaseOwner: owner },
        data: { status: "COMPLETED", completedAt: new Date(now), leaseOwner: null, leaseExpiresAt: null, lastError: null },
      });
      return res.count === 1;
    },

    async fail(jobId, owner, _now, nextRetryAt, error) {
      const res = await db.syncJob.updateMany({
        where: { id: jobId, leaseOwner: owner },
        data: {
          status: nextRetryAt === null ? "PERMANENTLY_FAILED" : "RETRY_SCHEDULED",
          nextRetryAt: nextRetryAt === null ? null : new Date(nextRetryAt),
          leaseOwner: null,
          leaseExpiresAt: null,
          lastError: error.slice(0, 500),
        },
      });
      return res.count === 1;
    },

    async reclaimExpired(now, maxAttempts, limit) {
      // Bounded sweep: abandoned processing leases past their expiry.
      const abandoned = await db.syncJob.findMany({
        where: { status: "PROCESSING", leaseExpiresAt: { lt: new Date(now) } },
        take: limit,
        select: { id: true, attempts: true },
      });
      if (abandoned.length === 0) return 0;

      const exhaustedIds = abandoned.filter((j) => j.attempts >= maxAttempts).map((j) => j.id);
      const retryableIds = abandoned.filter((j) => j.attempts < maxAttempts).map((j) => j.id);

      await db.$transaction([
        ...(exhaustedIds.length
          ? [db.syncJob.updateMany({
              where: { id: { in: exhaustedIds } },
              data: { status: "PERMANENTLY_FAILED", leaseOwner: null, leaseExpiresAt: null, nextRetryAt: null },
            })]
          : []),
        ...(retryableIds.length
          ? [db.syncJob.updateMany({
              where: { id: { in: retryableIds } },
              data: { status: "PENDING", leaseOwner: null, leaseExpiresAt: null, nextRetryAt: new Date(now) },
            })]
          : []),
      ]);
      return abandoned.length;
    },
  };
}

function toClaimable(row: {
  id: string; status: string; attempts: number;
  leaseOwner: string | null; leaseExpiresAt: Date | null; nextRetryAt: Date | null;
}): ClaimableJob {
  return {
    id: row.id,
    status: row.status.toLowerCase() as SyncJobStatus,
    attempts: row.attempts,
    leaseOwner: row.leaseOwner,
    leaseExpiresAt: row.leaseExpiresAt ? row.leaseExpiresAt.getTime() : null,
    nextRetryAt: row.nextRetryAt ? row.nextRetryAt.getTime() : null,
  };
}
