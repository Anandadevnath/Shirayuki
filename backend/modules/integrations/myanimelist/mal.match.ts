import { ANILIST_MATCH } from "../../../config/constants.ts";
import { scoreCandidate as scoreAniListCandidate, type ProviderAnime } from "../anilist/anilist.match.ts";

export type { ProviderAnime };

interface MalCandidate {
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

export function rankCandidates(scored: MalScoredCandidate[]): MalScoredCandidate[] {
  return [...scored]
    .filter((c) => c.confidence >= ANILIST_MATCH.CANDIDATE_MIN)
    .sort((a, b) => b.confidence - a.confidence);
}

