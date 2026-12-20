import { test } from "node:test";
import assert from "node:assert/strict";

import {
  MAL_STATUSES,
  toMalStatus,
  fromMalStatus,
  isMalStatus,
  isTerminalMalStatus,
  shouldApplyAutoMalStatus,
  normalizeProgress,
  buildMalProgressSnapshot,
  type AppStatus,
} from "./mal.status.ts";

test("every app status maps to a valid MAL status and back", () => {
  const apps: AppStatus[] = ["WATCHING", "PLANNING", "COMPLETED", "ON_HOLD", "DROPPED"];
  for (const a of apps) {
    const s = toMalStatus(a);
    assert.ok(MAL_STATUSES.includes(s), `${a} → ${s} must be a MAL status`);
    assert.equal(fromMalStatus(s), a);
  }
});

test("exact MAL status strings map to the expected app statuses", () => {
  assert.equal(toMalStatus("WATCHING"), "watching");
  assert.equal(toMalStatus("PLANNING"), "plan_to_watch");
  assert.equal(toMalStatus("COMPLETED"), "completed");
  assert.equal(toMalStatus("ON_HOLD"), "on_hold");
  assert.equal(toMalStatus("DROPPED"), "dropped");
});

test("only the exact MAL enum strings are accepted", () => {
  assert.equal(isMalStatus("watching"), true);
  assert.equal(isMalStatus("plan_to_watch"), true);
  assert.equal(isMalStatus("WATCHING"), false);
  assert.equal(isMalStatus("onhold"), false);
  assert.equal(isMalStatus("plan-to-watch"), false);
});

test("terminal statuses protect an auto write", () => {
  assert.equal(isTerminalMalStatus("completed"), true);
  assert.equal(isTerminalMalStatus("dropped"), true);
  assert.equal(isTerminalMalStatus("on_hold"), true);
  assert.equal(isTerminalMalStatus("watching"), false);
});

test("shouldApplyAutoMalStatus blocks a downgrade of a terminal status", () => {
  assert.equal(shouldApplyAutoMalStatus("completed", "watching", false), false);
  assert.equal(shouldApplyAutoMalStatus("completed", "on_hold", false), false);
  assert.equal(shouldApplyAutoMalStatus("dropped", "plan_to_watch", false), false);
  assert.equal(shouldApplyAutoMalStatus("dropped", "watching", false), true);
  assert.equal(shouldApplyAutoMalStatus("on_hold", "dropped", false), true);
  assert.equal(shouldApplyAutoMalStatus("watching", "watching", false), true);
  assert.equal(shouldApplyAutoMalStatus("completed", "watching", true), true);
});

test("normalizeProgress clamps to a non-negative integer", () => {
  assert.equal(normalizeProgress(-5), 0);
  assert.equal(normalizeProgress(3.9), 3);
  assert.equal(normalizeProgress(Number.NaN), 0);
});

test("buildMalProgressSnapshot only carries status + episode count", () => {
  const snap = buildMalProgressSnapshot("WATCHING", 12);
  assert.deepEqual(snap, { status: "watching", numWatchedEpisodes: 12 });
  assert.deepEqual(Object.keys(snap).sort(), ["numWatchedEpisodes", "status"]);
});
