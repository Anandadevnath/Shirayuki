/**
 * AniList identity matching (§AniList). Pure scoring + the auto-verify decision.
 *
 * The provider payload carries no AniList id, so identity is resolved by
 * searching AniList's `Media` and scoring each hit on title / format / year.
 * Two layers: candidate rows (every scored result) and a single verified
 * binding, set only when the match is unambiguous AND high-confidence.
 *
 * Remakes / sequels / specials are DIFFERENT provider anime with their own
 * slugs, so the scorer requires format agreement and a year within ±1 — a bare
 * near-title match ("Season 2" vs "Season 1") stays a candidate, never verified.
 *
 * Leaf module: imports only config constants — safe under `node --test`.
 */

import { ANILIST_MATCH } from "../../../config/constants.ts";

export interface ProviderAnime {
  id: string;
  title: string;
  type: string | null;
  year: number | null;
  episodes?: number | null;
}

export interface AniListCandidate {
  anilistId: number;
  title: string;
  /** AniList alternative titles (romaji/english/native/synonyms). */
  altTitles?: string[];
  type: string | null;
  year: number | null;
  episodes: number | null;
  /** AniList also exposes idMal — useful as a corroborating signal, not required. */
  idMal?: number | null;
}

export interface ScoredCandidate {
  anilistId: number;
  title: string;
  score: number;
  confidence: number;
  reasons: string[];
}

/** Lowercase, drop bracket groups, strip punctuation, drop leading articles. */
export function normalizeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\[(][^\])]*[\])]/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1]!, prev[j]! + 1, prev[j - 1]! + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n]!;
}

export function titleSimilarity(a: string, b: string): number {
  const s = normalizeTitle(a);
  const t = normalizeTitle(b);
  if (!s && !t) return 1;
  if (!s || !t) return 0;
  if (s === t) return 1;
  return 1 - levenshtein(s, t) / Math.max(s.length, t.length);
}

/** AniList format enum → normalized bucket for comparison. */
const FORMAT_ALIASES: Record<string, string> = {
  tv: "tv",
  tv_short: "special",
  movie: "movie",
  ova: "ova",
  ona: "ona",
  special: "special",
  music: "music",
};

export function normalizeFormat(type: string | null | undefined): string | null {
  if (!type) return null;
  return FORMAT_ALIASES[type.trim().toLowerCase()] ?? null;
}

/** Score one candidate; higher is better. `confidence` is score clamped to [0,1]. */
export function scoreCandidate(provider: ProviderAnime, mal: AniListCandidate): ScoredCandidate {
  const reasons: string[] = [];
  let score = 0;

  const variants = [mal.title, ...(mal.altTitles ?? [])];
  let best = 0;
  for (const v of variants) best = Math.max(best, titleSimilarity(provider.title, v));
  score += best * 0.7;
  if (best === 1) reasons.push("exact title");
  else if (best >= 0.9) reasons.push("near-exact title");
  else reasons.push(`title ${Math.round(best * 100)}%`);

  const pf = normalizeFormat(provider.type);
  const mf = normalizeFormat(mal.type);
  if (pf && mf) {
    if (pf === mf) {
      score += 0.2;
      reasons.push("format match");
    } else {
      score -= 0.25;
      reasons.push("format mismatch");
    }
  }

  if (provider.year != null && mal.year != null) {
    const diff = Math.abs(provider.year - mal.year);
    if (diff === 0) {
      score += 0.1;
      reasons.push("same year");
    } else if (diff <= ANILIST_MATCH.YEAR_TOLERANCE) {
      score += 0.05;
      reasons.push("year ±1");
    } else {
      score -= 0.3;
      reasons.push(`year off by ${diff}`);
    }
  }

  if (provider.episodes != null && mal.episodes != null) {
    if (provider.episodes === mal.episodes) {
      score += 0.05;
      reasons.push("episode count match");
    } else if (Math.abs(provider.episodes - mal.episodes) > 6) {
      score -= 0.1;
      reasons.push("episode count differs");
    }
  }

  const confidence = Math.max(0, Math.min(1, score));
  return { anilistId: mal.anilistId, title: mal.title, score, confidence, reasons };
}

export function confidenceFor(provider: ProviderAnime, candidate: AniListCandidate): number {
  return scoreCandidate(provider, candidate).confidence;
}

/**
 * Pick the single mapping to auto-verify, or null to stay pending.
 * Auto-verify ONLY when one candidate clears HIGH_CONFIDENCE, its runner-up is
 * clearly behind (margin ≥ 0.1), and it doesn't collide with another title's
 * verified AniList id.
 */
export function chooseBestMapping(
  scored: ScoredCandidate[],
  conflictingAniListIds: ReadonlySet<number> = new Set(),
): ScoredCandidate | null {
  const ranked = [...scored].sort((a, b) => b.confidence - a.confidence);
  const top = ranked[0];
  if (!top || top.confidence < ANILIST_MATCH.HIGH_CONFIDENCE) return null;
  if (conflictingAniListIds.has(top.anilistId)) return null;

  const runnerUp = ranked[1];
  const margin = runnerUp ? top.confidence - runnerUp.confidence : 1;
  if (margin < 0.1) return null;

  return top;
}

/** Candidates worth persisting for later user confirmation, best first. */
export function rankCandidates(scored: ScoredCandidate[]): ScoredCandidate[] {
  return [...scored]
    .filter((c) => c.confidence >= ANILIST_MATCH.CANDIDATE_MIN)
    .sort((a, b) => b.confidence - a.confidence);
}
