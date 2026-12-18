import { NextRequest } from "next/server";
import { watchedSchema } from "@/backend/schemas";
import { createPlaybackService } from "@/backend/modules/playback/playback.service";
import { createHistoryRepo } from "@/backend/repositories/history.repo";
import { createWatchlistService } from "@/backend/modules/watchlist/watchlist.service";
import { createWatchlistRepo } from "@/backend/repositories/watchlist.repo";
import { createSettingsService } from "@/backend/modules/settings/settings.service";
import { createSettingsRepo } from "@/backend/repositories/settings.repo";
import { requireUser } from "@/backend/services/session";
import { enqueueCompletionSync } from "@/backend/jobs/enqueue";
import { enqueueMalCompletionSync } from "@/backend/jobs/enqueue.mal";
import { drainSyncJobsInBackground } from "@/backend/jobs/drain";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** POST /api/history/episode/watched — idempotent manual "mark watched". */
export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const parsed = watchedSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid request.");

  try {
    const db = getDb();
    const playback = createPlaybackService(createHistoryRepo(db));
    const result = await playback.markWatched(user.id, parsed.data.animeId, {
      episodeId: parsed.data.episodeId,
      episodeNumber: parsed.data.episodeNumber,
      title: parsed.data.title ?? null,
      poster: parsed.data.poster ?? null,
    });

    if (result.newlyCompleted) {
      const settings = await createSettingsService(createSettingsRepo(db)).get(user.id);
      // Ordered chain: watchlist update first, then enqueue the AniList sync that
      // depends on it. Never awaited by the response.
      void (async () => {
        await createWatchlistService(createWatchlistRepo(db))
          .onCompleted(user.id, parsed.data.animeId, parsed.data.episodeNumber, settings.tracking.autoManageWatchlist)
          .catch(() => {});
        await enqueueCompletionSync(db, {
          userId: user.id,
          animeId: parsed.data.animeId,
          episodeNumber: parsed.data.episodeNumber,
          completionEventId: result.completionEventId,
        }).catch(() => {});
        // ...and a MyAnimeList push for the same completion (no-op if unlinked).
        await enqueueMalCompletionSync(db, {
          userId: user.id,
          animeId: parsed.data.animeId,
          episodeNumber: parsed.data.episodeNumber,
          completionEventId: result.completionEventId,
        }).catch(() => {});
        await drainSyncJobsInBackground(db);
      })();
    }

    return ok({ completed: result.completed, newlyCompleted: result.newlyCompleted });
  } catch (err) {
    return errorResponse(err);
  }
}
