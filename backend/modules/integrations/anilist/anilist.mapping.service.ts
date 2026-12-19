import type { PrismaClient } from "@/lib/db";
import {
  chooseBestMapping,
  rankCandidates,
  scoreCandidate,
  type ProviderAnime,
  type ScoredCandidate,
} from "./anilist.match.ts";
import {
  upsertCandidate,
  verifyMapping,
  verifiedAniListIdsInUse,
  listCandidates,
  type MappingRecord,
} from "../../../repositories/mapping.repo.ts";

export interface AniListSearchFn {
  (opts: { query: string; type?: string | null }): Promise<
    Array<{
      anilistId: number;
      title: string;
      altTitles: string[];
      type: string | null;
      year: number | null;
      episodes: number | null;
    }>
  >;
}

interface ResolveResult {
  verified: MappingRecord | null;
  candidates: ScoredCandidate[];
}

export async function resolveMapping(
  db: PrismaClient,
  search: AniListSearchFn,
  provider: ProviderAnime,
): Promise<ResolveResult> {
  const results = await search({ query: provider.title, type: provider.type });
  const scored = results.map((r) =>
    scoreCandidate(provider, {
      anilistId: r.anilistId,
      title: r.title,
      altTitles: r.altTitles,
      type: r.type,
      year: r.year,
      episodes: r.episodes,
    }),
  );

  const conflicting = await verifiedAniListIdsInUse(db, provider.id);
  const best = chooseBestMapping(scored, conflicting);

  for (const c of rankCandidates(scored)) {
    await upsertCandidate(db, {
      providerId: provider.id,
      anilistId: c.anilistId,
      title: provider.title,
      anilistTitle: c.title,
      confidence: c.confidence,
      score: c.score,
    });
  }

  if (best) {
    const verified = await verifyMapping(db, provider.id, best.anilistId, "SEARCH");
    return { verified, candidates: rankCandidates(scored) };
  }

  return { verified: null, candidates: rankCandidates(scored) };
}

export async function confirmMapping(db: PrismaClient, providerId: string, anilistId: number): Promise<MappingRecord> {
  return verifyMapping(db, providerId, anilistId, "USER");
}

export async function searchAniListMedia(opts: {
  query: string;
  type?: string | null;
}): Promise<
  Array<{ anilistId: number; title: string; altTitles: string[]; type: string | null; year: number | null; episodes: number | null }>
> {
  const { searchMedia } = await import("./anilist.client.ts");
  return searchMedia(opts);
}

export async function candidatesFor(db: PrismaClient, providerId: string): Promise<MappingRecord[]> {
  return listCandidates(db, providerId);
}
