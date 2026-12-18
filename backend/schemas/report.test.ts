import { test } from "node:test";
import assert from "node:assert/strict";

import { playbackReportSchema, reportCategorySchema } from "./index.ts";

test("report categories are the documented set", () => {
  assert.deepEqual(reportCategorySchema.options, [
    "VIDEO_WONT_PLAY",
    "WRONG_EPISODE",
    "SUBTITLE_ISSUE",
    "AUDIO_ISSUE",
    "INCORRECT_METADATA",
    "OTHER",
  ]);
});

test("a minimal report (animeId + category) parses", () => {
  const r = playbackReportSchema.safeParse({ animeId: "jjk-1", category: "VIDEO_WONT_PLAY" });
  assert.equal(r.success, true);
});

test("a full report parses and keeps optional identifiers", () => {
  const r = playbackReportSchema.safeParse({
    animeId: "jjk-1",
    episodeId: "ep-149955",
    episodeNumber: 3,
    category: "AUDIO_ISSUE",
    message: "Audio drifts out of sync after the intro.",
    server: "ZokoAnime",
    category_audio: "dub",
  });
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.episodeNumber, 3);
});

test("an unknown category is rejected", () => {
  const r = playbackReportSchema.safeParse({ animeId: "jjk-1", category: "SOMETHING_ELSE" });
  assert.equal(r.success, false);
});

test("an empty animeId is rejected", () => {
  const r = playbackReportSchema.safeParse({ animeId: "", category: "OTHER" });
  assert.equal(r.success, false);
});

test("an over-long message is rejected", () => {
  const r = playbackReportSchema.safeParse({
    animeId: "jjk-1",
    category: "OTHER",
    message: "x".repeat(1001),
  });
  assert.equal(r.success, false);
});

test("a non-sub/dub audio value is rejected", () => {
  const r = playbackReportSchema.safeParse({ animeId: "jjk-1", category: "OTHER", category_audio: "surround" });
  assert.equal(r.success, false);
});
