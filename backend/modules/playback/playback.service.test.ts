import { test } from "node:test";
import assert from "node:assert/strict";

import { createPlaybackService } from "./playback.service.ts";
import type { HistoryRepo, EpisodeProgressRecord } from "../../repositories/history.repo.ts";

function fakeHistoryRepo(): HistoryRepo & { rows: Map<string, EpisodeProgressRecord>; history: Map<string, unknown> } {
  const rows = new Map<string, EpisodeProgressRecord>();
  const history = new Map<string, unknown>();
  const key = (u: string, e: string) => `${u}:${e}`;
  return {
    rows,
    history,
    async findEpisode(userId, episodeId) {
      return rows.get(key(userId, episodeId)) ?? null;
    },
    async upsertEpisode(userId, animeId, data) {
      const k = key(userId, data.episodeId);
      const prev = rows.get(k);
      const row: EpisodeProgressRecord = {
        userId,
        animeId,
        episodeId: data.episodeId,
        episodeNumber: data.episodeNumber ?? prev?.episodeNumber ?? 0,
        title: data.title ?? prev?.title ?? null,
        poster: data.poster ?? prev?.poster ?? null,
        category: data.category ?? "sub",
        server: data.server ?? "",
        positionSec: data.positionSec ?? prev?.positionSec ?? 0,
        durationSec: data.durationSec ?? prev?.durationSec ?? 0,
        progressPct: data.progressPct ?? prev?.progressPct ?? 0,
        completed: data.completed ?? prev?.completed ?? false,
        completedAt: data.completedAt ?? prev?.completedAt ?? null,
        completionEventId: data.completionEventId ?? prev?.completionEventId ?? null,
        lastWatchedAt: data.lastWatchedAt ?? prev?.lastWatchedAt ?? new Date(0),
        updatedAt: data.lastWatchedAt ?? prev?.updatedAt ?? new Date(0),
      };
      rows.set(k, row);
      return row;
    },
    async upsertHistory(userId, animeId, data) {
      history.set(`${userId}:${animeId}`, data);
    },
    async listHistory() {
      return [];
    },
    async deleteHistory() {
      return 0;
    },
    async listEpisodeProgress() {
      return [];
    },
    async listCompletedEpisodeIds() {
      return [];
    },
  };
}

const input = (over: Record<string, unknown> = {}) => ({
  userId: "u1",
  animeId: "a1",
  episodeId: "ep1",
  episodeNumber: 1,
  title: "Pilot",
  positionSec: 100,
  durationSec: 1440,
  updatedAt: 1000,
  ...over,
});

test("persists progress and reports the percentage", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  const r = await svc.recordProgress(input({ positionSec: 720 }), 80);
  assert.equal(r.accepted, true);
  assert.equal(r.progressPct, 50);
  assert.equal(r.completed, false);
  assert.equal(repo.rows.get("u1:ep1")!.positionSec, 720);
});

test("ignores a trivially-early write (below MIN_PERSIST_SECONDS)", async () => {
  const svc = createPlaybackService(fakeHistoryRepo(), () => 5000);
  const r = await svc.recordProgress(input({ positionSec: 2 }), 80);
  assert.equal(r.accepted, false);
});

test("threshold completion fires exactly once", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  const first = await svc.recordProgress(input({ positionSec: 1200, updatedAt: 1000 }), 80);
  assert.equal(first.newlyCompleted, true);
  const second = await svc.recordProgress(input({ positionSec: 1210, updatedAt: 2000 }), 80);
  assert.equal(second.completed, true);
  assert.equal(second.newlyCompleted, false, "not completed twice");
});

test("a stale backwards write does not regress stored position", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  await svc.recordProgress(input({ positionSec: 900, updatedAt: 2000 }), 80);
  await svc.recordProgress(input({ positionSec: 100, updatedAt: 1000 }), 80); // stale
  assert.equal(repo.rows.get("u1:ep1")!.positionSec, 900);
});

test("rewatch safety: same episode completed twice yields one state", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  await svc.recordProgress(input({ positionSec: 1400 }), 80);
  await svc.recordProgress(input({ positionSec: 5, updatedAt: 5000 }), 80); // user restarts
  const row = repo.rows.get("u1:ep1")!;
  assert.equal(row.completed, true, "stays completed through a rewatch");
});

test("manual mark-watched is idempotent and always completes", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  const first = await svc.markWatched("u1", "a1", { episodeId: "ep1", episodeNumber: 1 });
  assert.equal(first.newlyCompleted, true);
  const second = await svc.markWatched("u1", "a1", { episodeId: "ep1", episodeNumber: 1 });
  assert.equal(second.completed, true);
  assert.equal(second.newlyCompleted, false);
});

test("cross-user isolation of progress", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  await svc.recordProgress(input({ userId: "u1", positionSec: 500 }), 80);
  const other = await svc.recordProgress(input({ userId: "u2", positionSec: 900 }), 80);
  assert.equal(other.progressPct, (900 / 1440) * 100);
  assert.equal(repo.rows.get("u1:ep1")!.positionSec, 500);
  assert.equal(repo.rows.get("u2:ep1")!.positionSec, 900);
});

test("resume returns the stored position and duration", async () => {
  const repo = fakeHistoryRepo();
  const svc = createPlaybackService(repo, () => 5000);
  await svc.recordProgress(input({ positionSec: 300 }), 80);
  const resume = await svc.getResume("u1", "ep1");
  assert.equal(resume.positionSec, 300);
  assert.equal(resume.durationSec, 1440);
});
