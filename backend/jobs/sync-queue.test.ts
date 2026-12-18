import { test } from "node:test";
import assert from "node:assert/strict";

import {
  drainJobs,
  isClaimable,
  backoffMs,
  type ClaimableJob,
  type JobStore,
  type JobProcessor,
} from "./sync-queue.ts";

/* ── Fake store: an in-memory JobStore whose mutations are synchronous, so we
 *    can prove the atomic-claim arbiter behaves when two drainers race. ─────── */

class FakeStore implements JobStore {
  jobs = new Map<string, ClaimableJob>();
  completeCalls: string[] = [];

  add(job: Partial<ClaimableJob> & { id: string }): ClaimableJob {
    const full: ClaimableJob = {
      status: "pending",
      attempts: 0,
      leaseOwner: null,
      leaseExpiresAt: null,
      nextRetryAt: null,
      ...job,
    };
    this.jobs.set(job.id, full);
    return full;
  }

  async findClaimable(now: number, limit: number): Promise<ClaimableJob[]> {
    return [...this.jobs.values()]
      .filter((j) => isClaimable(j, now))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, limit);
  }

  /** The arbiter: the check-and-set is one synchronous step, so exactly one wins. */
  async claimOne(job: ClaimableJob, owner: string, now: number, leaseMs: number): Promise<boolean> {
    const current = this.jobs.get(job.id);
    if (!current || !isClaimable(current, now)) return false;
    this.jobs.set(job.id, {
      ...current,
      status: "processing",
      leaseOwner: owner,
      leaseExpiresAt: now + leaseMs,
      attempts: current.attempts + 1,
    });
    return true;
  }

  async findOwned(jobId: string, owner: string): Promise<ClaimableJob | null> {
    const j = this.jobs.get(jobId);
    return j && j.leaseOwner === owner ? j : null;
  }

  async complete(jobId: string, owner: string, _now: number): Promise<boolean> {
    const j = this.jobs.get(jobId);
    if (!j || j.leaseOwner !== owner) return false;
    this.jobs.set(jobId, { ...j, status: "completed", leaseOwner: null, leaseExpiresAt: null });
    this.completeCalls.push(jobId);
    return true;
  }

  async fail(jobId: string, owner: string, _now: number, nextRetryAt: number | null, _error: string): Promise<boolean> {
    const j = this.jobs.get(jobId);
    if (!j || j.leaseOwner !== owner) return false;
    this.jobs.set(jobId, {
      ...j,
      status: nextRetryAt === null ? "permanently_failed" : "retry_scheduled",
      nextRetryAt,
      leaseOwner: null,
      leaseExpiresAt: null,
    });
    return true;
  }

  async reclaimExpired(now: number, maxAttempts: number, limit: number): Promise<number> {
    let n = 0;
    for (const j of this.jobs.values()) {
      if (n >= limit) break;
      if (j.status === "processing" && j.leaseExpiresAt !== null && j.leaseExpiresAt < now) {
        if (j.attempts >= maxAttempts) {
          this.jobs.set(j.id, { ...j, status: "permanently_failed", nextRetryAt: null });
        } else {
          this.jobs.set(j.id, { ...j, status: "pending", nextRetryAt: now, leaseOwner: null, leaseExpiresAt: null });
        }
        n += 1;
      }
    }
    return n;
  }
}

const ok: JobProcessor = { process: async () => {} };
const boom: JobProcessor = { process: async () => { throw new Error("provider 500"); } };
const fixedNow = (t: number) => () => t;

test("a NULL-lease pending job IS claimable (the classic silent bug)", () => {
  const store = new FakeStore();
  store.add({ id: "j1", status: "pending", leaseExpiresAt: null });
  assert.equal(isClaimable(store.jobs.get("j1")!, 1000), true);
});

test("a live lease held by another worker is NOT claimable", () => {
  const store = new FakeStore();
  store.add({ id: "j1", status: "processing", leaseOwner: "w1", leaseExpiresAt: 5000 });
  assert.equal(isClaimable(store.jobs.get("j1")!, 1000), false);
});

test("an expired processing lease IS claimable (abandoned worker)", () => {
  const store = new FakeStore();
  store.add({ id: "j1", status: "processing", leaseOwner: "dead", leaseExpiresAt: 500 });
  assert.equal(isClaimable(store.jobs.get("j1")!, 1000), true);
});

test("retry_scheduled is claimable only after nextRetryAt", () => {
  const store = new FakeStore();
  store.add({ id: "j1", status: "retry_scheduled", nextRetryAt: 2000 });
  assert.equal(isClaimable(store.jobs.get("j1")!, 1000), false);
  assert.equal(isClaimable(store.jobs.get("j1")!, 2000), true);
});

test("two concurrent claimers → exactly one wins the same job", async () => {
  const store = new FakeStore();
  const job = store.add({ id: "j1" });
  const [a, b] = await Promise.all([
    store.claimOne(job, "workerA", 1000, 60_000),
    store.claimOne(job, "workerB", 1000, 60_000),
  ]);
  assert.equal([a, b].filter(Boolean).length, 1, "exactly one claim must win");
  assert.equal(store.jobs.get("j1")!.attempts, 1, "attempts increments once, not twice");
});

test("drain processes a claimable job and completes it", async () => {
  const store = new FakeStore();
  store.add({ id: "j1" });
  const res = await drainJobs(store, ok, { owner: "w1", now: fixedNow(1000) });
  assert.equal(res.claimed, 1);
  assert.equal(res.completed, 1);
  assert.equal(store.jobs.get("j1")!.status, "completed");
});

test("two drains racing the same job: only one completes it", async () => {
  const store = new FakeStore();
  store.add({ id: "j1" });
  const [r1, r2] = await Promise.all([
    drainJobs(store, ok, { owner: "w1", now: fixedNow(1000) }),
    drainJobs(store, ok, { owner: "w2", now: fixedNow(1000) }),
  ]);
  assert.equal(r1.completed + r2.completed, 1);
  assert.equal(store.completeCalls.length, 1);
});

test("failure schedules a retry, then a later drain retries it", async () => {
  const store = new FakeStore();
  store.add({ id: "j1" });
  const first = await drainJobs(store, boom, { owner: "w1", now: fixedNow(1000), rand: () => 0 });
  assert.equal(first.failed, 1);
  const after = store.jobs.get("j1")!;
  assert.equal(after.status, "retry_scheduled");
  assert.equal(after.attempts, 1);
  // rand()=0 → zero backoff, so it's immediately due again.
  const second = await drainJobs(store, ok, { owner: "w1", now: fixedNow(1000) });
  assert.equal(second.completed, 1);
});

test("attempts cap moves a job to permanently_failed (no infinite retry)", async () => {
  const store = new FakeStore();
  store.add({ id: "j1", attempts: 4 });
  const res = await drainJobs(store, boom, { owner: "w1", now: fixedNow(1000), maxAttempts: 5, rand: () => 0 });
  assert.equal(res.failed, 1);
  assert.equal(store.jobs.get("j1")!.status, "permanently_failed");
  assert.equal(store.jobs.get("j1")!.nextRetryAt, null);
});

test("abandoned processing lease is reclaimed by a later drain", async () => {
  const store = new FakeStore();
  store.add({ id: "j1", status: "processing", leaseOwner: "dead", leaseExpiresAt: 500, attempts: 1 });
  const res = await drainJobs(store, ok, { owner: "w1", now: fixedNow(1000) });
  assert.equal(res.reclaimed, 1);
  assert.equal(store.jobs.get("j1")!.status, "completed");
});

test("a worker that lost the race does not double-process", async () => {
  const store = new FakeStore();
  store.add({ id: "j1" });
  let processed = 0;
  const counting: JobProcessor = { process: async () => { processed += 1; } };
  await Promise.all([
    drainJobs(store, counting, { owner: "w1", now: fixedNow(1000) }),
    drainJobs(store, counting, { owner: "w2", now: fixedNow(1000) }),
  ]);
  assert.equal(processed, 1);
});

test("backoff is exponential and jitter-bounded", () => {
  assert.equal(backoffMs(1, 1000, 100000, () => 0.5), 500); // base
  assert.equal(backoffMs(2, 1000, 100000, () => 0.5), 1000); // 2x
  assert.equal(backoffMs(3, 1000, 100000, () => 0.5), 2000); // 4x
  assert.ok(backoffMs(50, 1000, 100000, () => 1) <= 100000, "capped at max");
});
