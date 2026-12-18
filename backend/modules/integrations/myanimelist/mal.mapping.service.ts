/**
 * MyAnimeList mapping service. Unlike AniList, MAL ids are frequently present
 * upstream (`malId`), so resolution is id-first:
 *
 *   1. If the provider payload carries a MAL id, verify it directly — no search,
 *      no fuzzy matching (unless that id is already claimed by another title).
 *   2. Otherwise fall back to MAL search + the tested scorer, auto-verifying only
 *      an unambiguous high-confidence result and persisting the rest as
 *      candidates for user confirmation.
 */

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
  listCandidates,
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

export interface ResolveResult {
  verified: MappingRecord | null;
  candidates: MalScoredCandidate[];
}

/**
 * Resolve a MAL mapping. `provider.malId` (when known) short-circuits search.
 */
export async function resolveMapping(
  db: PrismaClient,
  search: MalSearchFn,
  provider: ProviderAnime & { malId?: number | null },
): Promise<ResolveResult> {
  const conflicting = await verifiedMalIdsInUse(db, provider.id);

  // 1. Direct id from the upstream payload — verify unless another title owns it.
  if (typeof provider.malId === "number" && provider.malId > 0) {
    if (!conflicting.has(provider.malId)) {
      try {
        const verified = await verifyMapping(db, provider.id, provider.malId, "SEARCH");
        return { verified, candidates: [] };
      } catch (err) {
        // A race/unique violation → fall through to search rather than fail.
        if (!(err instanceof MappingConflictError)) throw err;
      }
    }
    // id is claimed elsewhere → do NOT auto-verify; fall through to search so the
    // user can pick a different entry.
  }

  // 2. Search fallback.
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

/** Confirm a candidate the user picked in the UI (manual → verified). */
export async function confirmMapping(db: PrismaClient, providerId: string, malId: number): Promise<MappingRecord> {
  return verifyMapping(db, providerId, malId, "USER");
}

/** Search-fn adapter over the MAL REST client (injectable for tests). */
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

export async function candidatesFor(db: PrismaClient, providerId: string): Promise<MappingRecord[]> {
  return listCandidates(db, providerId);
}
