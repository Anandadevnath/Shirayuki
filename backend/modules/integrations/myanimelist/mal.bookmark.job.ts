import type { PrismaClient } from "@/lib/db";
import { resolveForBookmark, type BookmarkAnime } from "./mal.bookmark.ts";
import { getCapabilities } from "../../../config/capabilities.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { enqueueMalCompletionSync } from "../../../jobs/enqueue.mal.ts";
import { drainSyncJobsInBackground } from "../../../jobs/drain.ts";

export async function syncBookmarkToMal(db: PrismaClient, userId: string, anime: BookmarkAnime): Promise<void> {
  const caps = getCapabilities();
  if (!caps.database || !caps.malOAuth || !caps.tokenEncryption) return;

  const connection = await createTrackerRepo(db).find(userId, "MYANIMELIST");
  if (!connection || connection.revoked) return;

  const { mapped } = await resolveForBookmark(db, anime);
  if (!mapped) return;

  await enqueueMalCompletionSync(db, {
    userId,
    animeId: anime.animeId,
    episodeNumber: 0,
    completionEventId: null,
  }).catch(() => {});
  await drainSyncJobsInBackground(db);
}
