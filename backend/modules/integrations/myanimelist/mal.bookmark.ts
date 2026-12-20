import type { PrismaClient } from "@/lib/db";
import { findVerifiedMapping } from "../../../repositories/mal.mapping.repo.ts";
import { resolveMapping, searchMalAnime, type MalSearchFn } from "./mal.mapping.service.ts";
import type { ProviderAnime } from "./mal.match.ts";

export interface BookmarkAnime {
  animeId: string;
  title: string;
  type?: string | null;
  year?: number | null;
  episodes?: number | null;
  malId?: number | null;
}

interface ResolveForBookmarkDeps {
  search?: MalSearchFn;
}

interface ResolveForBookmarkResult {
  mapped: boolean;
  malId: number | null;
}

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
    year: anime.year ?? null,
    episodes: anime.episodes ?? null,
    malId: anime.malId ?? null,
  };
  const { verified } = await resolveMapping(db, search, provider);

  return verified ? { mapped: true, malId: verified.malId } : { mapped: false, malId: null };
}
