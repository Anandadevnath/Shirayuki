/**
 * Bookmark → MyAnimeList side effects. The off-response-path pipeline that
 * resolves a MAL mapping and then enqueues + drains a sync for a just-bookmarked
 * title.
 *
 * Imports the drain chain (→ `next/headers`), so this module is NOT safe under
 * `node --test`; the testable resolution logic lives in `mal.bookmark.ts`.
 */

import type { PrismaClient } from "@/lib/db";
import { resolveForBookmark, type BookmarkAnime } from "./mal.bookmark.ts";
import { getCapabilities } from "../../../config/capabilities.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { enqueueMalCompletionSync } from "../../../jobs/enqueue.mal.ts";
import { drainSyncJobsInBackground } from "../../../jobs/drain.ts";

/**
 * Only runs when MAL is configured AND the user has a live connection; resolves
 * a mapping, then enqueues + drains a sync for the title. Swallows every error.
 */
export async function syncBookmarkToMal(db: PrismaClient, userId: string, anime: BookmarkAnime): Promise<void> {
  const caps = getCapabilities();
  if (!caps.database || !caps.malOAuth || !caps.tokenEncryption) return;

  const connection = await createTrackerRepo(db).find(userId, "MYANIMELIST");
  if (!connection || connection.revoked) return; // not linked → bookmark stays local

  const { mapped } = await resolveForBookmark(db, anime);
  if (!mapped) return; // ambiguous → candidates stored for the settings UI

  await enqueueMalCompletionSync(db, {
    userId,
    animeId: anime.animeId,
    episodeNumber: 0,
    completionEventId: null,
  }).catch(() => {});
  await drainSyncJobsInBackground(db);
}
