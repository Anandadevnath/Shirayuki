#!/usr/bin/env node
/**
 * Standalone sync worker (§9) for self-hosting.
 *
 * It drains the SAME durable queue with the SAME atomic-claim logic as the
 * in-request drain and the cron route — it just runs as a long-lived loop with a
 * stable owner id and a bounded interval.
 *
 * ── How to run ─────────────────────────────────────────────────────────────
 * This file uses the same TypeScript modules as the app. Node 24+ strips types
 * natively, so run it against the TS sources directly:
 *
 *     node --experimental-strip-types backend/jobs/worker.mjs
 *
 * (or compile first and point it at the emitted JS). It requires the same env as
 * the app: DATABASE_URL (pooled), plus ANILIST_CLIENT_ID /
 * ANILIST_CLIENT_SECRET / TOKEN_ENCRYPTION_KEY to actually push. Without
 * AniList env it idles.
 *
 * ── On serverless ──────────────────────────────────────────────────────────
 * Vercel Hobby cannot run a persistent process or sub-daily cron. On Vercel you
 * rely on the in-request drain + the /api/cron/sync-jobs route (Pro for
 * sub-daily). This worker is for a VM/container/self-hosted deployment.
 */

import { drainSyncJobs } from "./drain.ts";

const INTERVAL_MS = Number(process.env.WORKER_INTERVAL_MS ?? 30_000);
const OWNER = `worker:${process.pid}`;

if (!process.env.DATABASE_URL) {
  console.error("[sync-worker] DATABASE_URL is not set — nothing to do. Exiting.");
  process.exit(1);
}

let stopping = false;
process.on("SIGINT", () => { stopping = true; console.log("[sync-worker] stopping…"); });
process.on("SIGTERM", () => { stopping = true; console.log("[sync-worker] stopping…"); });

async function tick() {
  try {
    const { getDb } = await import("../../lib/db.ts");
    const result = await drainSyncJobs(getDb(), { owner: OWNER });
    if (result.claimed || result.reclaimed) {
      console.log(`[sync-worker] claimed=${result.claimed} completed=${result.completed} failed=${result.failed} reclaimed=${result.reclaimed}`);
    }
  } catch (err) {
    console.error("[sync-worker] drain error:", err instanceof Error ? err.message : err);
  }
}

console.log(`[sync-worker] started (owner=${OWNER}, interval=${INTERVAL_MS}ms)`);
await tick();
const timer = setInterval(() => {
  if (stopping) {
    clearInterval(timer);
    process.exit(0);
  }
  void tick();
}, INTERVAL_MS);
