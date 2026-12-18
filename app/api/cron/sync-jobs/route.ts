/**
 * Cron drain (§9). Guarded by CRON_SECRET — Vercel sends
 * `Authorization: Bearer <CRON_SECRET>` for scheduled invocations; we also
 * accept `?secret=` for manual/self-hosted pokes. Runs the abandoned-lease
 * sweep + claims + processes due jobs.
 */

import { NextRequest } from "next/server";
import { drainSyncJobs } from "@/backend/jobs/drain";
import { getDb, isDbConfigured } from "@/lib/db";
import { getCapabilities } from "@/backend/config/capabilities";
import { fail, disabled } from "@/backend/services/http";

export const runtime = "nodejs";
// Never cached — this mutates job state.
export const dynamic = "force-dynamic";

function authorize(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  if (header === `Bearer ${secret}`) return true;
  const qs = new URL(req.url).searchParams.get("secret");
  return qs === secret;
}

async function handle(req: NextRequest) {
  const caps = getCapabilities();
  if (!caps.cron) return disabled("Sync cron", "CRON_NOT_CONFIGURED");
  if (!authorize(req)) return fail(401, "Unauthorized.");
  if (!isDbConfigured()) return disabled("Sync", "DB_NOT_CONFIGURED");

  try {
    const result = await drainSyncJobs(getDb(), { owner: "cron" });
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return fail(500, err instanceof Error ? err.message : "drain failed");
  }
}

export const GET = handle;
export const POST = handle;
