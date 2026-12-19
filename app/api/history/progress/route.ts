import { NextRequest } from "next/server";
import { progressSchema } from "@/backend/schemas";
import { createPlaybackService } from "@/backend/modules/playback/playback.service";
import { createHistoryRepo } from "@/backend/repositories/history.repo";
import { createSettingsService } from "@/backend/modules/settings/settings.service";
import { createSettingsRepo } from "@/backend/repositories/settings.repo";
import { createWatchlistService } from "@/backend/modules/watchlist/watchlist.service";
import { createWatchlistRepo } from "@/backend/repositories/watchlist.repo";
import { requireUser } from "@/backend/services/session";
import { enqueueCompletionSync } from "@/backend/jobs/enqueue";
import { enqueueMalCompletionSync } from "@/backend/jobs/enqueue.mal";
import { drainSyncJobsInBackground } from "@/backend/jobs/drain";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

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
  const parsed = progressSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid progress payload.");

  try {
    const db = getDb();
    const settings = await createSettingsService(createSettingsRepo(db)).get(user.id);
    const playback = createPlaybackService(createHistoryRepo(db));
    const result = await playback.recordProgress(
      { userId: user.id, ...parsed.data },
      settings.tracking.completionThreshold,
    );

    if (result.accepted) {
      void (async () => {
        const watchlist = createWatchlistService(createWatchlistRepo(db));
        await watchlist
          .onPlayback(
            user.id,
            {
              animeId: parsed.data.animeId,
              title: parsed.data.title ?? "",
              poster: parsed.data.poster ?? null,
            },
            settings.tracking.autoManageWatchlist,
          )
          .catch(() => {});

        if (!result.newlyCompleted) return;

        await watchlist
          .onCompleted(user.id, parsed.data.animeId, parsed.data.episodeNumber, settings.tracking.autoManageWatchlist)
          .catch(() => {});

        await enqueueCompletionSync(db, {
          userId: user.id,
          animeId: parsed.data.animeId,
          episodeNumber: parsed.data.episodeNumber,
          completionEventId: result.completionEventId,
        }).catch(() => {});
        await enqueueMalCompletionSync(db, {
          userId: user.id,
          animeId: parsed.data.animeId,
          episodeNumber: parsed.data.episodeNumber,
          completionEventId: result.completionEventId,
        }).catch(() => {});
        await drainSyncJobsInBackground(db);
      })();
    }

    return ok({
      accepted: result.accepted,
      completed: result.completed,
      newlyCompleted: result.newlyCompleted,
      progressPct: result.progressPct,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
