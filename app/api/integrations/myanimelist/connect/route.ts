import { beginAuthorization, readMalOAuthConfig } from "@/backend/modules/integrations/myanimelist/mal.oauth";
import { requireUser } from "@/backend/services/session";
import { errorResponse, requireDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

/** GET /api/integrations/myanimelist/connect — 302 to MAL's authorize page. */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  const config = readMalOAuthConfig();
  if (!config || !config.redirectUri) return disabled("MyAnimeList", "MAL_NOT_CONFIGURED");

  try {
    const user = await requireUser();
    const url = await beginAuthorization(config, user.id, config.redirectUri);
    return Response.redirect(url, 302);
  } catch (err) {
    return errorResponse(err);
  }
}
