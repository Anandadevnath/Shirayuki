import type { SettingsRepo, UserSettingsRecord } from "../../repositories/settings.repo.ts";
import { serializeSettings } from "../../schemas/serialize.ts";
import type { SettingsPatch, ProfilePatch } from "../../schemas/index.ts";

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

interface SettingsService {
  get(userId: string): Promise<ReturnType<typeof serializeSettings>>;
  patchGeneral(userId: string, patch: SettingsPatch): Promise<ReturnType<typeof serializeSettings>>;
  updateProfile(
    userId: string,
    patch: ProfilePatch,
  ): Promise<{ settings: ReturnType<typeof serializeSettings>; username: string | null }>;
}

export function createSettingsService(repo: SettingsRepo): SettingsService {
  async function load(userId: string): Promise<UserSettingsRecord> {
    return (await repo.find(userId)) ?? (await repo.seedDefaults(userId));
  }

  return {
    async get(userId) {
      return serializeSettings((await load(userId)) as never);
    },

    async patchGeneral(userId, patch) {
      await load(userId);
      const updated = await repo.update(userId, sanitizePatch(patch));
      return serializeSettings(updated as never);
    },

    async updateProfile(userId, patch) {
      await load(userId);
      const clean = sanitizePatch({
        ...patch,
        website: patch.website === "" ? null : patch.website,
        avatarUrl: patch.avatarUrl === "" ? null : patch.avatarUrl,
      });
      const updated = await repo.update(userId, clean);
      const settings = serializeSettings(updated as never);
      return { settings, username: settings.profile.username };
    },
  };
}
