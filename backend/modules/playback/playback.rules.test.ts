import { test } from "node:test";
import assert from "node:assert/strict";

import {
  decideCompletion,
  shouldAcceptProgress,
  mergeProgress,
  progressPct,
  isReliableDuration,
  completionEventIdFor,
  positionBucket,
  type ExistingProgress,
  type ProgressInput,
} from "./playback.rules.ts";

const base: ProgressInput = {
  userId: "u1",
  animeId: "witch-hat-atelier-18133",
  episodeId: "ep-opaque-hash-1",
  episodeNumber: 1,
  positionSec: 0,
  durationSec: 1440,
  updatedAt: 1000,
};

const existingAt = (over: Partial<ExistingProgress> = {}): ExistingProgress => ({
  positionSec: 0,
  durationSec: 1440,
  completed: false,
  lastWatchedAt: 500,
  updatedAt: 500,
  completionEventId: null,
  ...over,
});

test("progressPct computes a sane percentage", () => {
  assert.equal(progressPct(720, 1440), 50);
  assert.equal(progressPct(1152, 1440), 80);
  assert.equal(progressPct(0, 1440), 0);
  assert.equal(progressPct(2000, 1440), 100, "clamped to 100");
});

test("short durations are unreliable (no completion math on previews)", () => {
  assert.equal(isReliableDuration(30), false);
  assert.equal(isReliableDuration(59), false);
  assert.equal(isReliableDuration(60), true);
  assert.equal(isReliableDuration(1440), true);
  assert.equal(progressPct(30, 30), 0, "unreliable duration → 0%");
});

test("completes at or above the 80% default threshold", () => {
  const d79 = decideCompletion({ ...base, positionSec: Math.floor(1440 * 0.79) }, null);
  const d80 = decideCompletion({ ...base, positionSec: Math.floor(1440 * 0.8) }, null);
  assert.equal(d79.completed, false);
  assert.equal(d80.completed, true);
  assert.equal(d80.newlyCompleted, true);
});

test("a custom threshold is honored", () => {
  const at60 = decideCompletion({ ...base, positionSec: Math.floor(1440 * 0.6) }, null, 50);
  assert.equal(at60.completed, true);
  const at60High = decideCompletion({ ...base, positionSec: Math.floor(1440 * 0.6) }, null, 90);
  assert.equal(at60High.completed, false);
});

test("an unreliable-duration progress never completes", () => {
  const d = decideCompletion({ ...base, durationSec: 20, positionSec: 20 }, null);
  assert.equal(d.completed, false);
});

test("completed is monotonic: a rewind does not un-complete", () => {
  const d = decideCompletion(
    { ...base, positionSec: 10 },
    existingAt({ completed: true, completionEventId: "evt-1" }),
  );
  assert.equal(d.completed, true);
  assert.equal(d.newlyCompleted, false, "was already complete");
  assert.equal(d.completionEventId, "evt-1", "keeps the original event id");
});

test("completion event id is deterministic per (user, episode, position)", () => {
  const a = completionEventIdFor("u1", "ep1", 1152);
  const b = completionEventIdFor("u1", "ep1", 1152);
  assert.equal(a, b, "same bucket → same id (dedupable)");
  assert.notEqual(a, completionEventIdFor("u1", "ep1", 1153));
  assert.notEqual(a, completionEventIdFor("u2", "ep1", 1152));
  assert.equal(positionBucket(1152.9), 1152);
});

test("a client-supplied completion event id is honored", () => {
  const d = decideCompletion(
    { ...base, positionSec: 1400, completionEventId: "client-uuid-abc" },
    null,
  );
  assert.equal(d.newlyCompleted, true);
  assert.equal(d.completionEventId, "client-uuid-abc");
});

test("duplicate completion events produce the same id (DB unique → no double-count)", () => {
  const first = decideCompletion({ ...base, positionSec: 1440 }, null);
  const second = decideCompletion({ ...base, positionSec: 1440 }, null);
  assert.equal(first.completionEventId, second.completionEventId);
});

test("monotonic guard rejects a stale backwards write", () => {
  const existing = existingAt({ positionSec: 500, updatedAt: 10_000 });
  // Older timestamp AND a rewind → rejected.
  assert.equal(shouldAcceptProgress({ positionSec: 100, updatedAt: 9_000 }, existing), false);
});

test("monotonic guard accepts forward motion", () => {
  const existing = existingAt({ positionSec: 500, updatedAt: 10_000 });
  assert.equal(shouldAcceptProgress({ positionSec: 900, updatedAt: 10_000 }, existing), true);
});

test("monotonic guard accepts a deliberate rewind from a NEWER write", () => {
  const existing = existingAt({ positionSec: 500, updatedAt: 10_000 });
  assert.equal(shouldAcceptProgress({ positionSec: 100, updatedAt: 11_000 }, existing), true);
});

test("mergeProgress keeps a reliable duration when the new value is unreliable", () => {
  const existing = existingAt({ positionSec: 500, durationSec: 1440, updatedAt: 10_000 });
  const merged = mergeProgress({ ...base, positionSec: 600, durationSec: 0, updatedAt: 11_000 }, existing);
  assert.equal(merged.durationSec, 1440, "keeps the known-good duration");
  assert.equal(merged.positionSec, 600);
});

test("mergeProgress ignores a stale backwards write entirely", () => {
  const existing = existingAt({ positionSec: 500, durationSec: 1440, updatedAt: 10_000, lastWatchedAt: 10_000 });
  const merged = mergeProgress({ ...base, positionSec: 100, updatedAt: 9_000 }, existing);
  assert.equal(merged.positionSec, 500, "keeps stored position");
  assert.equal(merged.watchedAt, 10_000, "does not regress lastWatchedAt");
});

test("no existing row → first write always accepted", () => {
  assert.equal(shouldAcceptProgress({ positionSec: 42, updatedAt: 1 }, null), true);
});
