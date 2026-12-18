/**
 * MAL identity matching. MAL search results DO carry a numeric id, but the same
 * scoring engine as AniList is reused so the two providers rank/decide
 * identically — the scorer is id-agnostic (it reads title/type/year/episodes and
 * returns the id it was given).
 *
 * The primary MAL identity source is the upstream `malId` when the provider
 * payload has one (see mal.mapping.service.ts); this module handles the
 * search-based fallback.
 *
 * Leaf module: imports the shared scorer + config constants only — safe under
 * `node --test`.
 */

import { ANILIST_MATCH } from "../../../config/constants.ts";
import { scoreCandidate as scoreAniListCandidate, normalizeTitle, type ProviderAnime, type ScoredCandidate } from "../anilist/anilist.match.ts";

export type { ProviderAnime };

export interface MalCandidate {
  malId: number;
  title: string;
  altTitles?: string[];
  type: string | null;
  year: number | null;
  episodes: number | null;
}

export interface MalScoredCandidate {
  malId: number;
  title: string;
  score: number;
  confidence: number;
  reasons: string[];
}

/**
 * Score one MAL candidate. Delegates to the shared engine: `anilistId` in the
 * engine's result IS the numeric id it was handed, which here is the `malId`.
 */
export function scoreCandidate(provider: ProviderAnime, mal: MalCandidate): MalScoredCandidate {
  const s = scoreAniListCandidate(provider, {
    anilistId: mal.malId,
    title: mal.title,
    altTitles: mal.altTitles,
    type: mal.type,
    year: mal.year,
    episodes: mal.episodes,
  });
  return { malId: s.anilistId, title: s.title, score: s.score, confidence: s.confidence, reasons: s.reasons };
}

/**
 * Pick the single MAL mapping to auto-verify, or null to stay pending.
 * Auto-verify ONLY when one candidate clears HIGH_CONFIDENCE, its runner-up is
 * clearly behind (margin ≥ 0.1), and it doesn't collide with another title's
 * verified malId.
 */
export function chooseBestMapping(
  scored: MalScoredCandidate[],
  conflictingMalIds: ReadonlySet<number> = new Set(),
): MalScoredCandidate | null {
  const ranked = [...scored].sort((a, b) => b.confidence - a.confidence);
  const top = ranked[0];
  if (!top || top.confidence < ANILIST_MATCH.HIGH_CONFIDENCE) return null;
  if (conflictingMalIds.has(top.malId)) return null;

  const runnerUp = ranked[1];
  const margin = runnerUp ? top.confidence - runnerUp.confidence : 1;
  if (margin < 0.1) return null;

  return top;
}

/** Candidates worth persisting for later user confirmation, best first. */
export function rankCandidates(scored: MalScoredCandidate[]): MalScoredCandidate[] {
  return [...scored]
    .filter((c) => c.confidence >= ANILIST_MATCH.CANDIDATE_MIN)
    .sort((a, b) => b.confidence - a.confidence);
}

export { normalizeTitle, type ScoredCandidate };
