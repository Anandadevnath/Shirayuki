import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ANILIST_STATUSES,
  toAniListStatus,
  fromAniListStatus,
  isAniListStatus,
  isTerminalAniListStatus,
  shouldApplyAutoStatus,
  normalizeProgress,
  buildProgressSnapshot,
  type AppStatus,
} from "./anilist.status.ts";

test("every app status maps to a valid AniList status and back", () => {
  const apps: AppStatus[] = ["WATCHING", "PLANNING", "COMPLETED", "ON_HOLD", "DROPPED"];
  for (const a of apps) {
    const s = toAniListStatus(a);
    assert.ok(ANILIST_STATUSES.includes(s), `${a} → ${s} must be an AniList status`);
    assert.equal(fromAniListStatus(s), a);
  }
});

test("only the exact AniList enum strings are accepted", () => {
  assert.equal(isAniListStatus("CURRENT"), true);
  assert.equal(isAniListStatus("PAUSED"), true);
  assert.equal(isAniListStatus("current"), false);
  assert.equal(isAniListStatus("ON_HOLD"), false);
  assert.equal(isAniListStatus("watching"), false);
});

test("REPEATING reads back as WATCHING (rewatch)", () => {
  assert.equal(fromAniListStatus("REPEATING"), "WATCHING");
});

test("terminal statuses are COMPLETED/DROPPED/PAUSED", () => {
  assert.equal(isTerminalAniListStatus("COMPLETED"), true);
  assert.equal(isTerminalAniListStatus("DROPPED"), true);
  assert.equal(isTerminalAniListStatus("PAUSED"), true);
  assert.equal(isTerminalAniListStatus("CURRENT"), false);
  assert.equal(isTerminalAniListStatus("PLANNING"), false);
});

test("auto sync never downgrades a terminal AniList status", () => {
  assert.equal(shouldApplyAutoStatus("COMPLETED", "CURRENT", false), false);
  assert.equal(shouldApplyAutoStatus("COMPLETED", "PAUSED", false), false);
  assert.equal(shouldApplyAutoStatus("DROPPED", "PLANNING", false), false);
  assert.equal(shouldApplyAutoStatus("DROPPED", "CURRENT", false), true);
  assert.equal(shouldApplyAutoStatus("PAUSED", "DROPPED", false), true);
});

test("auto sync may advance a non-terminal status", () => {
  assert.equal(shouldApplyAutoStatus("CURRENT", "COMPLETED", false), true);
  assert.equal(shouldApplyAutoStatus("PLANNING", "CURRENT", false), true);
});

test("a user-initiated change may override even a terminal status", () => {
  assert.equal(shouldApplyAutoStatus("COMPLETED", "CURRENT", true), true);
});

test("progress is normalized to a non-negative integer", () => {
  assert.equal(normalizeProgress(12), 12);
  assert.equal(normalizeProgress(12.9), 12);
  assert.equal(normalizeProgress(-3), 0);
  assert.equal(normalizeProgress(NaN), 0);
});

test("progress snapshot never carries score/notes/tags", () => {
  const snap = buildProgressSnapshot("WATCHING", 7.9);
  assert.deepEqual(snap, { status: "CURRENT", progress: 7 });
  assert.deepEqual(Object.keys(snap).sort(), ["progress", "status"]);
});
