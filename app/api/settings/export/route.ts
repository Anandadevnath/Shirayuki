import { requireUser } from "@/backend/services/session";
import { createSettingsService } from "@/backend/modules/settings/settings.service";
import { createSettingsRepo } from "@/backend/repositories/settings.repo";
import { errorResponse, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/settings/export — documented JSON bundle (settings, watchlist, history). */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const db = getDb();
    const [settings, watchlist, history] = await Promise.all([
      createSettingsService(createSettingsRepo(db)).get(user.id),
      db.watchlistEntry.findMany({ where: { userId: user.id } }),
      db.watchHistoryEntry.findMany({ where: { userId: user.id } }),
    ]);

    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      watchlist: watchlist.map((w) => ({
        animeId: w.animeId,
        title: w.title,
        status: w.status,
        watchedEpisodes: w.watchedEpisodes,
        totalEpisodes: w.totalEpisodes,
      })),
      history: history.map((h) => ({
        animeId: h.animeId,
        title: h.title,
        episodeId: h.episodeId,
        episodeNumber: h.episodeNumber,
        seconds: h.seconds,
        duration: h.duration,
      })),
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="shirayuki-export.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return errorResponse(err);
  }
}
