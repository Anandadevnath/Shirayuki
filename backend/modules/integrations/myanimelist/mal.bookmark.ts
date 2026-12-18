/**
 * Bookmark → MyAnimeList resolution (pure/unit-testable part).
 *
 * Mirrors anilist.bookmark.ts: resolves a MAL mapping for a just-bookmarked
 * title, auto-verifying an unambiguous high-confidence match (or storing
 * candidates), so a bookmark can be synced to MAL.
 *
 * Leaf-ish module: imports only the mapping service + repo (no `next/headers`,
 * no drain chain), so it stays safe under `node --test`.
 */

import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../../../repositories/mal.mapping.repo.ts";
import { resolveMapping, searchMalAnime, type MalSearchFn } from "./mal.mapping.service.ts";
import type { ProviderAnime } from "./mal.match.ts";

export interface BookmarkAnime {
  animeId: string;
  title: string;
  type?: string | null;
  /** Upstream MAL id, when the provider payload carries one. */
  malId?: number | null;
}

export interface ResolveForBookmarkDeps {
  /** Injectable for tests — defaults to the real MAL search client. */
  search?: MalSearchFn;
}

export interface ResolveForBookmarkResult {
  mapped: boolean;
  malId: number | null;
}

/**
 * Resolve a MAL mapping for a just-bookmarked title. Never throws.
 * Short-circuits when already mapped; otherwise tries the upstream malId first
 * (id-based, no search) and falls back to title search.
 */
export async function resolveForBookmark(
  db: PrismaClient,
  anime: BookmarkAnime,
  deps: ResolveForBookmarkDeps = {},
): Promise<ResolveForBookmarkResult> {
  const existing = await findVerifiedMapping(db, anime.animeId);
  if (existing) return { mapped: true, malId: existing.malId };

  const search = deps.search ?? searchMalAnime;
  const provider: ProviderAnime & { malId?: number | null } = {
    id: anime.animeId,
    title: anime.title,
    type: anime.type ?? null,
    year: null,
    episodes: null,
    malId: anime.malId ?? null,
  };
  const { verified } = await resolveMapping(db, search, provider);

  return verified ? { mapped: true, malId: verified.malId } : { mapped: false, malId: null };
}
