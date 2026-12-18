import { NextRequest } from "next/server";
import { completeAuthorization, readMalOAuthConfig } from "@/backend/modules/integrations/myanimelist/mal.oauth";
import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireDb, getDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

/**
 * GET /api/integrations/myanimelist/callback — server-side code exchange
 * (with the PKCE verifier). Never a browser fetch (CSP forbids it). Redirects
 * back to settings.
 */
export async function GET(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  const config = readMalOAuthConfig();
  if (!config || !config.redirectUri) return disabled("MyAnimeList", "MAL_NOT_CONFIGURED");

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  const base = (process.env.APP_URL ?? url.origin).replace(/\/$/, "");

  if (error) {
    console.error("[mal-oauth] MyAnimeList returned error:", error, errorDescription ?? "");
    const reason = encodeURIComponent(`${error}${errorDescription ? `: ${errorDescription}` : ""}`);
    return Response.redirect(`${base}/settings?tab=myanimelist&mal=denied&reason=${reason}`, 302);
  }

  try {
    await completeAuthorization(config, createTrackerRepo(getDb()), { code, state }, config.redirectUri);
    return Response.redirect(`${base}/settings?tab=myanimelist&mal=connected`, 302);
  } catch (err) {
    console.error("[mal-oauth] callback failed:", err);
    const reason = err instanceof Error ? encodeURIComponent(err.message) : "unknown";
    return Response.redirect(`${base}/settings?tab=myanimelist&mal=error&reason=${reason}`, 302);
  }
}
