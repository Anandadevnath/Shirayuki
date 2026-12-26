import { test } from "node:test";
import assert from "node:assert/strict";
import { youtubeTrailerId } from "./trailer.ts";

const body = (id: unknown, site: unknown) => ({ data: { Media: { trailer: { id, site } } } });

test("returns a well-formed YouTube id", () => {
  assert.equal(youtubeTrailerId(body("abc_DEF-123", "youtube")), "abc_DEF-123");
});

test("rejects other sites, malformed ids and empty bodies", () => {
  assert.equal(youtubeTrailerId(body("abc_DEF-123", "dailymotion")), null);
  assert.equal(youtubeTrailerId(body("abc?autoplay=1", "youtube")), null);
  assert.equal(youtubeTrailerId(body(5, "youtube")), null);
  assert.equal(youtubeTrailerId(null), null);
  assert.equal(youtubeTrailerId({ data: { Media: { trailer: null } } }), null);
});
