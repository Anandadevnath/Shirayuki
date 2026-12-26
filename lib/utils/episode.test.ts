import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalEpisodeId, episodeNumberOf } from "./episode.ts";

test("old episode ids map to <animeId>~<number>", () => {
  assert.equal(canonicalEpisodeId("one-piece-1", "7"), "one-piece-1~7");
  assert.equal(canonicalEpisodeId("one-piece-1", "__ep-7"), "one-piece-1~7");
  assert.equal(canonicalEpisodeId("step-2-x", "step-2-x~12.5"), "step-2-x~12.5");
  assert.equal(canonicalEpisodeId("a", "abc"), "abc");
  assert.equal(canonicalEpisodeId("a", "f3c9d1", 7), "a~7");
  assert.equal(episodeNumberOf("step-2-x~12.5"), 12.5);
});
