import { NextRequest } from "next/server";
import { applyIdleStatuses } from "@/backend/modules/watchlist/watchlist.idle";
import { getDb, isDbConfigured } from "@/lib/db";
import { fail, disabled } from "@/backend/services/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorize(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  if (header === `Bearer ${secret}`) return true;
  return new URL(req.url).searchParams.get("secret") === secret;
}

async function handle(req: NextRequest) {
  if (!process.env.CRON_SECRET) return disabled("Auto status cron", "CRON_NOT_CONFIGURED");
  if (!authorize(req)) return fail(401, "Unauthorized.");
  if (!isDbConfigured()) return disabled("Auto status", "DB_NOT_CONFIGURED");
  try {
    const changed = await applyIdleStatuses(getDb());
    return Response.json({ ok: true, changed });
  } catch (err) {
    return fail(500, err instanceof Error ? err.message : "auto status failed");
  }
}

export const GET = handle;
export const POST = handle;
