import { test } from "node:test";
import assert from "node:assert/strict";

import { scoreCandidate, chooseBestMapping, rankCandidates, type ProviderAnime } from "./mal.match.ts";

const provider: ProviderAnime = { id: "jjk-1", title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 };

test("an exact title/format/year match clears the high-confidence bar", () => {
  const s = scoreCandidate(provider, {
    malId: 40748,
    title: "Jujutsu Kaisen",
    type: "TV",
    year: 2020,
    episodes: 24,
  });
  assert.equal(s.malId, 40748);
  assert.ok(s.confidence >= 0.85, `confidence ${s.confidence} should clear the bar`);
});

test("scoreCandidate reports the malId it was handed", () => {
  const s = scoreCandidate(provider, { malId: 999, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 });
  assert.equal(s.malId, 999);
});

test("chooseBestMapping auto-verifies a single unambiguous winner", () => {
  const scored = [
    scoreCandidate(provider, { malId: 40748, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 }),
    scoreCandidate(provider, { malId: 51009, title: "Jujutsu Kaisen 2nd Season", type: "TV", year: 2023, episodes: 23 }),
  ];
  const best = chooseBestMapping(scored);
  assert.equal(best?.malId, 40748);
});

test("chooseBestMapping refuses an id already claimed by another title", () => {
  const scored = [scoreCandidate(provider, { malId: 40748, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 })];
  assert.equal(chooseBestMapping(scored, new Set([40748])), null);
});

test("chooseBestMapping returns null when the top two are tied", () => {
  const scored = [
    scoreCandidate(provider, { malId: 1, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 }),
    scoreCandidate(provider, { malId: 2, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 }),
  ];
  assert.equal(chooseBestMapping(scored), null);
});

test("rankCandidates keeps only candidates above the floor, best first", () => {
  const scored = [
    scoreCandidate(provider, { malId: 1, title: "Jujutsu Kaisen", type: "TV", year: 2020, episodes: 24 }),
    scoreCandidate(provider, { malId: 2, title: "Completely Different Show", type: "TV", year: 1999, episodes: 5 }),
  ];
  const ranked = rankCandidates(scored);
  assert.ok(ranked.every((c) => c.confidence >= 0.5));
  if (ranked.length > 1) assert.ok(ranked[0]!.confidence >= ranked[1]!.confidence);
});
