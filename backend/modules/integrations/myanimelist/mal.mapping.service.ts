import type { PrismaClient } from "@/lib/db";
import {
  chooseBestMapping,
  rankCandidates,
  scoreCandidate,
  type ProviderAnime,
  type MalScoredCandidate,
} from "./mal.match.ts";
import {
  upsertCandidate,
  verifyMapping,
  verifiedMalIdsInUse,
} from "../../../repositories/mal.mapping.repo.ts";
import type { MappingRecord } from "../../../repositories/mapping.repo.ts";
import { MappingConflictError } from "../../../repositories/mapping.repo.ts";

export interface MalSearchFn {
  (opts: { query: string; type?: string | null }): Promise<
    Array<{
      malId: number;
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
  candidates: MalScoredCandidate[];
}

export async function resolveMapping(
  db: PrismaClient,
  search: MalSearchFn,
  provider: ProviderAnime & { malId?: number | null },
): Promise<ResolveResult> {
  const conflicting = await verifiedMalIdsInUse(db, provider.id);

  if (typeof provider.malId === "number" && provider.malId > 0) {
    if (!conflicting.has(provider.malId)) {
      try {
        const verified = await verifyMapping(db, provider.id, provider.malId, "SEARCH");
        return { verified, candidates: [] };
      } catch (err) {
        if (!(err instanceof MappingConflictError)) throw err;
      }
    }
  }

  const results = await search({ query: provider.title, type: provider.type });
  const scored: MalScoredCandidate[] = results.map((r) =>
    scoreCandidate(provider, {
      malId: r.malId,
      title: r.title,
      altTitles: r.altTitles,
      type: r.type,
      year: r.year,
      episodes: r.episodes,
    }),
  );

  const best = chooseBestMapping(scored, conflicting);

  for (const c of rankCandidates(scored)) {
    await upsertCandidate(db, {
      providerId: provider.id,
      malId: c.malId,
      title: provider.title,
      anilistTitle: c.title,
      confidence: c.confidence,
      score: c.score,
    });
  }

  if (best) {
    const verified = await verifyMapping(db, provider.id, best.malId, "SEARCH");
    return { verified, candidates: rankCandidates(scored) };
  }

  return { verified: null, candidates: rankCandidates(scored) };
}

export async function confirmMapping(db: PrismaClient, providerId: string, malId: number): Promise<MappingRecord> {
  return verifyMapping(db, providerId, malId, "USER");
}

export async function searchMalAnime(opts: {
  query: string;
  type?: string | null;
  clientId?: string;
}): Promise<
  Array<{ malId: number; title: string; altTitles: string[]; type: string | null; year: number | null; episodes: number | null }>
> {
  const { searchAnime } = await import("./mal.client.ts");
  const clientId = opts.clientId ?? process.env.MAL_CLIENT_ID ?? "";
  return searchAnime({ clientId, query: opts.query });
}
