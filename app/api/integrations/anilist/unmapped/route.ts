import { requireUser } from "@/backend/services/session";
import { createWatchlistRepo } from "@/backend/repositories/watchlist.repo";
import { candidatesFor } from "@/backend/modules/integrations/anilist/anilist.mapping.service";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/**
 * GET /api/integrations/anilist/unmapped — bookmarked titles that have no
 * VERIFIED AniList mapping, with their stored search candidates so the user can
 * confirm the right entry. DB-only (no AniList call): resolving candidates is
 * what the bookmark/sync paths do; this just surfaces what needs a decision.
 */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const db = getDb();

    const items = await createWatchlistRepo(db).list(user.id);
    if (items.length === 0) return ok({ items: [] });

    const verified = await db.animeMapping.findMany({
      where: { providerId: { in: items.map((i) => i.animeId) }, status: "VERIFIED" },
      select: { providerId: true },
    });
    const mappedIds = new Set(verified.map((m) => m.providerId));
    const unmapped = items.filter((i) => !mappedIds.has(i.animeId)).slice(0, 50);

    const rows = await Promise.all(
      unmapped.map(async (item) => ({
        providerId: item.animeId,
        title: item.title,
        poster: item.poster,
        type: item.type,
        candidates: (await candidatesFor(db, item.animeId)).map((c) => ({
          anilistId: c.anilistId,
          anilistTitle: c.anilistTitle,
          confidence: c.confidence,
        })),
      })),
    );

    return ok({ items: rows });
  } catch (err) {
    return errorResponse(err);
  }
}
