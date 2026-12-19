import type { PrismaClient } from "@/lib/db";
import { resolveForBookmark, type BookmarkAnime } from "./anilist.bookmark.ts";
import { getCapabilities } from "../../../config/capabilities.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { enqueueCompletionSync } from "../../../jobs/enqueue.ts";
import { drainSyncJobsInBackground } from "../../../jobs/drain.ts";

export async function syncBookmarkToAniList(db: PrismaClient, userId: string, anime: BookmarkAnime): Promise<void> {
  const caps = getCapabilities();
  if (!caps.database || !caps.anilistOAuth || !caps.tokenEncryption) return;

  const connection = await createTrackerRepo(db).find(userId, "ANILIST");
  if (!connection || connection.revoked) return;

  const { mapped } = await resolveForBookmark(db, anime);
  if (!mapped) return;

  await enqueueCompletionSync(db, {
    userId,
    animeId: anime.animeId,
    episodeNumber: 0,
    completionEventId: null,
  }).catch(() => {});
  await drainSyncJobsInBackground(db);
}
