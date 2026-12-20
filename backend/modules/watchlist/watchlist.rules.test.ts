import { test } from "node:test";
import assert from "node:assert/strict";

import {
  onPlaybackStart,
  onIdle,
  onEpisodeCompleted,
  onManualStatusChange,
  shouldAutoAdd,
  type WatchlistRow,
} from "./watchlist.rules.ts";

const row = (over: Partial<WatchlistRow> = {}): WatchlistRow => ({
  status: "PLANNING",
  statusSource: "auto",
  watchedEpisodes: 0,
  totalEpisodes: 12,
  lastWatchedEp: null,
  ...over,
});

test("first playback moves an untouched PLANNING entry to WATCHING", () => {
  const next = onPlaybackStart(row());
  assert.equal(next?.status, "WATCHING");
});

test("first playback creates a row when none exists", () => {
  const next = onPlaybackStart(null);
  assert.equal(next?.status, "WATCHING");
});

test("playback start does not clobber a manual status", () => {
  const next = onPlaybackStart(row({ status: "ON_HOLD", statusSource: "manual" }));
  assert.equal(next?.status, "ON_HOLD");
});

test("episode completion increments watchedEpisodes monotonically", () => {
  const { next } = onEpisodeCompleted(row({ status: "WATCHING", watchedEpisodes: 3 }), 4);
  assert.equal(next.watchedEpisodes, 4);
  assert.equal(next.lastWatchedEp, 4);
});

test("a replayed (older) completion does not decrease watchedEpisodes", () => {
  const { next } = onEpisodeCompleted(row({ status: "WATCHING", watchedEpisodes: 5 }), 3);
  assert.equal(next.watchedEpisodes, 5);
});

test("auto-completes ONLY when all episodes are watched and the total is known", () => {
  const { next, changed } = onEpisodeCompleted(row({ status: "WATCHING", watchedEpisodes: 11, totalEpisodes: 12 }), 12);
  assert.equal(next.status, "COMPLETED");
  assert.equal(changed, true);
});

test("never auto-completes an ongoing/unknown-length title", () => {
  const { next } = onEpisodeCompleted(row({ status: "WATCHING", watchedEpisodes: 100, totalEpisodes: null }), 101);
  assert.equal(next.status, "WATCHING", "ongoing title stays watching");
});

test("never auto-completes past a partial known total", () => {
  const { next } = onEpisodeCompleted(row({ status: "WATCHING", watchedEpisodes: 5, totalEpisodes: 12 }), 6);
  assert.equal(next.status, "WATCHING");
});

test("auto events never overwrite a MANUAL status", () => {
  const manual = row({ status: "ON_HOLD", statusSource: "manual", watchedEpisodes: 0, totalEpisodes: 12 });
  const { next } = onEpisodeCompleted(manual, 12);
  assert.equal(next.status, "ON_HOLD", "manual status preserved");
  assert.equal(next.watchedEpisodes, 12, "but progress still advances");
});

test("manual status change flips the source permanently", () => {
  const next = onManualStatusChange(row({ status: "WATCHING" }), "DROPPED");
  assert.equal(next.status, "DROPPED");
  assert.equal(next.statusSource, "manual");
  const after = onEpisodeCompleted({ ...next, watchedEpisodes: 11, totalEpisodes: 12 }, 12);
  assert.equal(after.next.status, "DROPPED");
});

test("auto-add only when enabled and no row exists", () => {
  assert.equal(shouldAutoAdd(null, true), true);
  assert.equal(shouldAutoAdd(null, false), false);
  assert.equal(shouldAutoAdd(row(), true), false);
});

test("watchlist import guards a zero/negative total from completing a title", () => {
  const { next } = onEpisodeCompleted(row({ status: "WATCHING", totalEpisodes: 0, watchedEpisodes: 0 }), 1);
  assert.equal(next.status, "WATCHING");
});

test("short first look files the anime as PLANNING, a real start as WATCHING", () => {
  assert.equal(onPlaybackStart(null, 20)?.status, "PLANNING");
  assert.equal(onPlaybackStart(null, 90)?.status, "WATCHING");
});

test("committed playback revives auto ON_HOLD and DROPPED entries", () => {
  assert.equal(onPlaybackStart(row({ status: "ON_HOLD" }), 120)?.status, "WATCHING");
  assert.equal(onPlaybackStart(row({ status: "DROPPED" }), 120)?.status, "WATCHING");
  assert.equal(onPlaybackStart(row({ status: "PLANNING" }), 10)?.status, "PLANNING");
});

test("manual entries are never revived or idled", () => {
  assert.equal(onPlaybackStart(row({ status: "DROPPED", statusSource: "manual" }), 120)?.status, "DROPPED");
  assert.equal(onIdle(row({ status: "WATCHING", statusSource: "manual" }), 400), null);
});

test("idle WATCHING goes ON_HOLD then DROPPED; other states are left alone", () => {
  assert.equal(onIdle(row({ status: "WATCHING" }), 3), null);
  assert.equal(onIdle(row({ status: "WATCHING" }), 20), "ON_HOLD");
  assert.equal(onIdle(row({ status: "WATCHING" }), 90), "DROPPED");
  assert.equal(onIdle(row({ status: "ON_HOLD" }), 20), null);
  assert.equal(onIdle(row({ status: "ON_HOLD" }), 90), "DROPPED");
  assert.equal(onIdle(row({ status: "COMPLETED" }), 400), null);
  assert.equal(onIdle(row({ status: "PLANNING" }), 400), null);
});
