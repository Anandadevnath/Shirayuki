import { beginAuthorization, readAniListOAuthConfig } from "@/backend/modules/integrations/anilist/anilist.oauth";
import { requireUser } from "@/backend/services/session";
import { errorResponse, requireDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

/** GET /api/integrations/anilist/connect — 302 to AniList's authorize page. */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  const config = readAniListOAuthConfig();
  if (!config || !config.redirectUri) return disabled("AniList", "ANILIST_NOT_CONFIGURED");

  try {
    const user = await requireUser();
    const url = await beginAuthorization(config, user.id, config.redirectUri);
    return Response.redirect(url, 302);
  } catch (err) {
    return errorResponse(err);
  }
}
