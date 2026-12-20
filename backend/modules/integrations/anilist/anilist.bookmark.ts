import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../../../repositories/mapping.repo.ts";
import { resolveMapping, searchAniListMedia, type AniListSearchFn } from "./anilist.mapping.service.ts";
import type { ProviderAnime } from "./anilist.match.ts";

export interface BookmarkAnime {
  animeId: string;
  title: string;
  type?: string | null;
  year?: number | null;
  episodes?: number | null;
}

interface ResolveForBookmarkDeps {
  search?: AniListSearchFn;
}

interface ResolveForBookmarkResult {
  mapped: boolean;
  anilistId: number | null;
}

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
    year: anime.year ?? null,
    episodes: anime.episodes ?? null,
  };
  const { verified } = await resolveMapping(db, search, provider);

  return verified ? { mapped: true, anilistId: verified.anilistId } : { mapped: false, anilistId: null };
}
