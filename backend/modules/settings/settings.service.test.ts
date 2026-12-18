import { test } from "node:test";
import assert from "node:assert/strict";

import { createSettingsService } from "./settings.service.ts";
import type { SettingsRepo, UserSettingsRecord } from "../../repositories/settings.repo.ts";

/** In-memory repo double with the real defaults shape. */
function fakeRepo(): SettingsRepo & { rows: Map<string, UserSettingsRecord> } {
  const rows = new Map<string, UserSettingsRecord>();
  const defaults = (userId: string): UserSettingsRecord => ({
    userId,
    username: null,
    displayName: null,
    bio: null,
    website: null,
    avatarUrl: null,
    resumePlayback: true,
    autoSkipIntro: false,
    autoSkipOutro: false,
    autoPlayNext: true,
    seekInterval: 10,
    preferredQuality: "auto",
    preferredCategory: "sub",
    defaultVolume: 1,
    startMuted: false,
    playbackRate: 1,
    captionsEnabled: false,
    theme: "dark",
    reduceMotion: false,
    trackingEnabled: true,
    completionThreshold: 80,
    autoManageWatchlist: true,
    autoRemoveCompleted: false,
    browserNotifications: false,
    notifyNewEpisodes: true,
    notifySyncErrors: true,
    onboardedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  });
  return {
    rows,
    async find(userId) {
      return rows.get(userId) ?? null;
    },
    async seedDefaults(userId) {
      const row = rows.get(userId) ?? defaults(userId);
      rows.set(userId, row);
      return row;
    },
    async update(userId, data) {
      const row = { ...(rows.get(userId) ?? defaults(userId)), ...data, updatedAt: new Date(1) };
      rows.set(userId, row);
      return row;
    },
  };
}

test("first read lazily seeds defaults (no account row required)", async () => {
  const repo = fakeRepo();
  const svc = createSettingsService(repo);
  const s = await svc.get("u1");
  assert.equal(s.tracking.completionThreshold, 80, "default threshold is 80%");
  assert.equal(s.playback.resumePlayback, true);
  assert.equal(s.general.theme, "dark");
  assert.equal(repo.rows.has("u1"), true, "row was seeded");
});

test("patch saves and reloads", async () => {
  const svc = createSettingsService(fakeRepo());
  await svc.patchGeneral("u1", { completionThreshold: 90, resumePlayback: false });
  const reloaded = await svc.get("u1");
  assert.equal(reloaded.tracking.completionThreshold, 90);
  assert.equal(reloaded.playback.resumePlayback, false);
});

test("read-only fields are ignored on patch (no privilege escalation)", async () => {
  const repo = fakeRepo();
  const svc = createSettingsService(repo);
  await svc.get("u1");
  await svc.patchGeneral("u1", { userId: "attacker", createdAt: "hacked" } as never);
  const row = repo.rows.get("u1")!;
  assert.equal(row.userId, "u1", "userId cannot be reassigned");
  assert.notEqual(row.createdAt, "hacked");
});

test("cross-user isolation: settings are per userId", async () => {
  const svc = createSettingsService(fakeRepo());
  await svc.patchGeneral("u1", { completionThreshold: 95 });
  const s2 = await svc.get("u2");
  assert.equal(s2.tracking.completionThreshold, 80, "u2 keeps its own defaults");
});

test("empty-string URL fields are stored as null", async () => {
  const repo = fakeRepo();
  const svc = createSettingsService(repo);
  await svc.updateProfile("u1", { website: "", avatarUrl: "" });
  const row = repo.rows.get("u1")!;
  assert.equal(row.website, null);
  assert.equal(row.avatarUrl, null);
});

test("profile update returns grouped settings including the username", async () => {
  const repo = fakeRepo();
  const svc = createSettingsService(repo);
  const { settings, username } = await svc.updateProfile("u1", { username: "yuki", displayName: "Yuki" });
  assert.equal(username, "yuki");
  assert.equal(settings.profile.displayName, "Yuki");
});
