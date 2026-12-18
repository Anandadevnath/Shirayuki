/**
 * Bookmark → AniList resolution (pure/unit-testable part).
 *
 * This is the missing link that made "Sync now" a no-op for a title the user had
 * merely bookmarked: bookmarking used to write only a watchlist row, while every
 * sync path requires a VERIFIED AnimeMapping. `resolveForBookmark` closes that
 * gap — it searches AniList, auto-verifies an unambiguous high-confidence match,
 * or stores candidates for the settings UI to confirm.
 *
 * Leaf-ish module: imports only the mapping service + repo (no `next/headers`,
 * no drain chain), so it stays safe under `node --test`. The side-effecting
 * pipeline that also enqueues + drains lives in `anilist.bookmark.job.ts`.
 */

import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../../../repositories/mapping.repo.ts";
import { resolveMapping, searchAniListMedia, type AniListSearchFn } from "./anilist.mapping.service.ts";
import type { ProviderAnime } from "./anilist.match.ts";

export interface BookmarkAnime {
  animeId: string;
  title: string;
  type?: string | null;
}

export interface ResolveForBookmarkDeps {
  /** Injectable for tests — defaults to the real AniList search client. */
  search?: AniListSearchFn;
}

export interface ResolveForBookmarkResult {
  /** True when a VERIFIED mapping now exists for the title. */
  mapped: boolean;
  anilistId: number | null;
}

/**
 * Resolve an AniList mapping for a just-bookmarked title. Never throws.
 *
 * Returns `{ mapped: false }` when AniList search finds no confident match
 * (candidates are stored for the settings UI) — the caller decides whether to
 * retry later. Already-mapped titles short-circuit without a search.
 */
export async function resolveForBookmark(
  db: PrismaClient,
  anime: BookmarkAnime,
  deps: ResolveForBookmarkDeps = {},
): Promise<ResolveForBookmarkResult> {
  const existing = await findVerifiedMapping(db, anime.animeId);
  if (existing) return { mapped: true, anilistId: existing.anilistId };

  const search = deps.search ?? searchAniListMedia;
  const provider: ProviderAnime = {
    id: anime.animeId,
    title: anime.title,
    type: anime.type ?? null,
    // The bookmark payload carries no year/episode count; the matcher scores on
    // what's present and simply skips those signals when they're null.
    year: null,
    episodes: null,
  };
  const { verified } = await resolveMapping(db, search, provider);

  return verified ? { mapped: true, anilistId: verified.anilistId } : { mapped: false, anilistId: null };
}
