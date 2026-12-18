/**
 * Settings service. Owns "seed defaults lazily on first read" and enforces that
 * only allowlisted fields are writable (profile identity fields are never
 * settable here). Callers pass the ALREADY-AUTHENTICATED user id — never one
 * from the request body.
 */

import type { SettingsRepo, UserSettingsRecord } from "../../repositories/settings.repo.ts";
import { serializeSettings } from "../../schemas/serialize.ts";
import type { SettingsPatch, ProfilePatch } from "../../schemas/index.ts";

/** Fields a user may never change through the settings API. */
const READ_ONLY_FIELDS = new Set(["userId", "createdAt", "updatedAt", "onboardedAt"]);

function sanitizePatch(patch: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (READ_ONLY_FIELDS.has(k)) continue;
    if (v === undefined) continue;
    clean[k] = v;
  }
  return clean;
}

export interface SettingsService {
  get(userId: string): Promise<ReturnType<typeof serializeSettings>>;
  patchGeneral(userId: string, patch: SettingsPatch): Promise<ReturnType<typeof serializeSettings>>;
  updateProfile(
    userId: string,
    patch: ProfilePatch,
  ): Promise<{ settings: ReturnType<typeof serializeSettings>; username: string | null }>;
}

export function createSettingsService(repo: SettingsRepo): SettingsService {
  async function load(userId: string): Promise<UserSettingsRecord> {
    // Lazy seed so no account row is required up front (plan §2).
    return (await repo.find(userId)) ?? (await repo.seedDefaults(userId));
  }

  return {
    async get(userId) {
      return serializeSettings((await load(userId)) as never);
    },

    async patchGeneral(userId, patch) {
      await load(userId); // ensure the row exists before update
      const updated = await repo.update(userId, sanitizePatch(patch));
      return serializeSettings(updated as never);
    },

    async updateProfile(userId, patch) {
      await load(userId);
      const clean = sanitizePatch({
        ...patch,
        // Empty-string URL fields are stored as null, not "".
        website: patch.website === "" ? null : patch.website,
        avatarUrl: patch.avatarUrl === "" ? null : patch.avatarUrl,
      });
      const updated = await repo.update(userId, clean);
      const settings = serializeSettings(updated as never);
      return { settings, username: settings.profile.username };
    },
  };
}

/** Discriminated error the routes translate into a status code. */
export class UsernameTakenError extends Error {
  readonly code = "USERNAME_TAKEN";
  constructor() {
    super("That username is already taken.");
    this.name = "UsernameTakenError";
  }
}
