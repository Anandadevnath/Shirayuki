/**
 * Bookmark → AniList side effects. The off-response-path pipeline that resolves
 * a mapping and then enqueues + drains a sync for a just-bookmarked title.
 *
 * Imports the drain chain (→ `next/headers`), so this module is NOT safe under
 * `node --test`; the testable resolution logic lives in `anilist.bookmark.ts`.
 */

import type { PrismaClient } from "@/lib/db";
import { resolveForBookmark, type BookmarkAnime } from "./anilist.bookmark.ts";
import { getCapabilities } from "../../../config/capabilities.ts";
import { createTrackerRepo } from "../../../repositories/tracker.repo.ts";
import { enqueueCompletionSync } from "../../../jobs/enqueue.ts";
import { drainSyncJobsInBackground } from "../../../jobs/drain.ts";

/**
 * Only runs when AniList is configured AND the user has a live connection;
 * resolves a mapping, then enqueues + drains a sync for the title. Swallows
 * every error — a bookmark must never fail because AniList is unreachable.
 */
export async function syncBookmarkToAniList(db: PrismaClient, userId: string, anime: BookmarkAnime): Promise<void> {
  const caps = getCapabilities();
  if (!caps.database || !caps.anilistOAuth || !caps.tokenEncryption) return;

  const connection = await createTrackerRepo(db).find(userId, "ANILIST");
  if (!connection || connection.revoked) return; // not linked → bookmark stays local

  const { mapped } = await resolveForBookmark(db, anime);
  if (!mapped) return; // ambiguous → candidates stored for the settings UI

  await enqueueCompletionSync(db, {
    userId,
    animeId: anime.animeId,
    episodeNumber: 0,
    completionEventId: null,
  }).catch(() => {});
  await drainSyncJobsInBackground(db);
}
