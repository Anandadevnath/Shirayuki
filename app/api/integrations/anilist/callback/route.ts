import { NextRequest } from "next/server";
import { completeAuthorization, readAniListOAuthConfig } from "@/backend/modules/integrations/anilist/anilist.oauth";
import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireDb, getDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

/**
 * GET /api/integrations/anilist/callback — server-side code exchange.
 * Never a browser fetch (CSP forbids it). Redirects back to settings.
 */
export async function GET(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  const config = readAniListOAuthConfig();
  if (!config || !config.redirectUri) return disabled("AniList", "ANILIST_NOT_CONFIGURED");

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const base = (process.env.APP_URL ?? url.origin).replace(/\/$/, "");

  if (error) {
    console.error("[anilist-oauth] AniList returned error:", error, errorDescription ?? "");
    const reason = encodeURIComponent(`${error}${errorDescription ? `: ${errorDescription}` : ""}`);
    return Response.redirect(`${base}/settings?tab=anilist&anilist=denied&reason=${reason}`, 302);
  }

  try {
    await completeAuthorization(config, createTrackerRepo(getDb()), { code, state }, config.redirectUri);
    return Response.redirect(`${base}/settings?tab=anilist&anilist=connected`, 302);
  } catch (err) {
    console.error("[anilist-oauth] callback failed:", err);
    const reason = err instanceof Error ? encodeURIComponent(err.message) : "unknown";
    return Response.redirect(`${base}/settings?tab=anilist&anilist=error&reason=${reason}`, 302);
  }
}
