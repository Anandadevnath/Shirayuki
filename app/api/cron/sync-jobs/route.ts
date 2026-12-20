import { NextRequest } from "next/server";
import { drainSyncJobs } from "@/backend/jobs/drain";
import { isCronAuthorized } from "@/lib/api/cron-auth";
import { getDb, isDbConfigured } from "@/lib/db";
import { getCapabilities } from "@/backend/config/capabilities";
import { fail, disabled } from "@/backend/services/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(req: NextRequest) {
  const caps = getCapabilities();
  if (!caps.cron) return disabled("Sync cron", "CRON_NOT_CONFIGURED");
  if (!isCronAuthorized(req)) return fail(401, "Unauthorized.");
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
