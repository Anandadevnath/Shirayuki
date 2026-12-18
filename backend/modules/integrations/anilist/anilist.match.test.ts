import { test } from "node:test";
import assert from "node:assert/strict";

import {
  chooseBestMapping,
  confidenceFor,
  normalizeTitle,
  scoreCandidate,
  type AniListCandidate,
  type ProviderAnime,
} from "./anilist.match.ts";

const provider = (over: Partial<ProviderAnime> = {}): ProviderAnime => ({
  id: "boruto-1",
  title: "Boruto: Naruto Next Generations",
  type: "TV",
  year: 2017,
  episodes: 293,
  ...over,
});

const cand = (over: Partial<AniListCandidate> = {}): AniListCandidate => ({
  anilistId: 97940,
  title: "Boruto: Naruto Next Generations",
  type: "TV",
  year: 2017,
  episodes: 293,
  ...over,
});

test("normalizes punctuation, brackets and case", () => {
  assert.equal(normalizeTitle("Witch Hat Atelier (TV)"), "witch hat atelier");
  assert.equal(normalizeTitle("  The   BEST  "), "best");
});

test("confidence is 1 for an exact title/format/year match", () => {
  assert.equal(confidenceFor(provider(), cand()), 1);
});

test("a sequel near-match by title is NOT high-confidence", () => {
  const c = confidenceFor(
    provider({ title: "Attack on Titan Season 2", year: 2017, episodes: 12 }),
    cand({ title: "Attack on Titan", year: 2013, episodes: 25, anilistId: 16498 }),
  );
  assert.ok(c < 0.85, `sequel must not auto-verify (got ${c})`);
});

test("format mismatch (movie vs TV) tanks confidence", () => {
  const c = confidenceFor(
    provider({ title: "Kimi no Na wa", type: "TV", year: 2016 }),
    cand({ title: "Kimi no Na wa", type: "MOVIE", year: 2016 }),
  );
  assert.ok(c < 0.85);
});

test("a year within ±1 is tolerated", () => {
  assert.equal(confidenceFor(provider({ year: 2024 }), cand({ year: 2023 })), 1);
});

test("auto-verify picks the unambiguous high-confidence candidate", () => {
  const results = [scoreCandidate(provider(), cand({ anilistId: 1 }))];
  const best = chooseBestMapping(results);
  assert.equal(best?.anilistId, 1);
  assert.ok(best && best.confidence >= 0.85);
});

test("chooseBestMapping rejects ambiguous near-ties", () => {
  const results = [
    scoreCandidate(provider(), cand({ anilistId: 10, title: "Boruto: Naruto Next Generations" })),
    scoreCandidate(provider(), cand({ anilistId: 11, title: "Boruto: Naruto Next Generations (Dub)" })),
  ];
  assert.equal(chooseBestMapping(results, new Set()), null);
});

test("a conflicting verified AniList id blocks auto-verification", () => {
  const results = [scoreCandidate(provider(), cand({ anilistId: 97940 }))];
  assert.equal(chooseBestMapping(results, new Set([97940])), null);
});

test("no candidate above threshold → no mapping", () => {
  const results = [scoreCandidate(provider(), cand({ title: "Completely Different", anilistId: 99 }))];
  assert.equal(chooseBestMapping(results), null);
});

test("AniList alt titles are considered for the match", () => {
  const c = confidenceFor(
    provider({ title: "Shingeki no Kyojin" }),
    cand({ title: "Attack on Titan", altTitles: ["Shingeki no Kyojin"], type: "TV", year: 2017, episodes: 293 }),
  );
  assert.ok(c >= 0.85, `alt-title match should be confident (got ${c})`);
});
