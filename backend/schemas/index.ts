/**
 * Request/response schemas shared across backend routes. Every route validates
 * its input with one of these so a malformed body never reaches a service.
 *
 * Leaf module: zod only — safe to import from `node --test` (zod resolves under
 * Node's ESM loader because it ships real ESM).
 */

import { z } from "zod";

/* ── Auth ─────────────────────────────────────────────────────────────────── */

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(200, "Password must be at most 200 characters.");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(60).optional(),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: passwordSchema,
});

export const resetRequestSchema = z.object({ email: emailSchema });
export const resetConfirmSchema = z.object({
  token: z.string().min(10).max(512),
  newPassword: passwordSchema,
});

/* ── Settings ─────────────────────────────────────────────────────────────── */

const hexColor = /^#[0-9a-fA-F]{6}$/;

export const settingsPatchSchema = z
  .object({
    // playback
    resumePlayback: z.boolean().optional(),
    autoSkipIntro: z.boolean().optional(),
    autoSkipOutro: z.boolean().optional(),
    autoPlayNext: z.boolean().optional(),
    seekInterval: z.number().int().min(5).max(120).optional(),
    preferredQuality: z.enum(["auto", "1080", "720", "480", "360"]).optional(),
    preferredCategory: z.enum(["sub", "dub"]).optional(),
    defaultVolume: z.number().min(0).max(1).optional(),
    startMuted: z.boolean().optional(),
    playbackRate: z.number().min(0.25).max(3).optional(),
    captionsEnabled: z.boolean().optional(),
    // general
    theme: z.enum(["dark", "light", "system"]).optional(),
    reduceMotion: z.boolean().optional(),
    // tracking / watchlist
    trackingEnabled: z.boolean().optional(),
    completionThreshold: z.number().int().min(50).max(99).optional(),
    autoManageWatchlist: z.boolean().optional(),
    autoRemoveCompleted: z.boolean().optional(),
    // notifications
    browserNotifications: z.boolean().optional(),
    notifyNewEpisodes: z.boolean().optional(),
    notifySyncErrors: z.boolean().optional(),
  })
  .strict();

export const profilePatchSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9_-]+$/, "Use letters, numbers, dashes or underscores.")
      .optional(),
    displayName: z.string().trim().min(1).max(60).optional(),
    bio: z.string().trim().max(500).optional(),
    website: z.string().trim().url("Enter a valid URL.").max(300).optional().or(z.literal("")),
    avatarUrl: z.string().trim().url("Enter a valid image URL.").max(500).optional().or(z.literal("")),
    // color is a documented, non-secret profile accent (optional).
    accentColor: z.string().regex(hexColor).optional(),
  })
  .strict();

export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

/* ── Watch progress ───────────────────────────────────────────────────────── */

export const progressSchema = z.object({
  animeId: z.string().min(1).max(200),
  episodeId: z.string().min(1).max(200),
  episodeNumber: z.number().int().min(0).max(10000),
  title: z.string().max(300).nullable().optional(),
  poster: z.string().max(500).nullable().optional(),
  category: z.enum(["sub", "dub"]).default("sub"),
  server: z.string().max(100).default(""),
  positionSec: z.number().min(0).max(60 * 60 * 24),
  durationSec: z.number().min(0).max(60 * 60 * 24),
  updatedAt: z.number().int().optional(),
  completionEventId: z.string().max(200).nullable().optional(),
});

export const watchedSchema = z.object({
  animeId: z.string().min(1).max(200),
  episodeId: z.string().min(1).max(200),
  episodeNumber: z.number().int().min(0).max(10000),
  title: z.string().max(300).nullable().optional(),
  poster: z.string().max(500).nullable().optional(),
});

/* ── Watchlist ────────────────────────────────────────────────────────────── */

export const watchlistStatusSchema = z.enum(["WATCHING", "PLANNING", "COMPLETED", "ON_HOLD", "DROPPED"]);

export const watchlistUpsertSchema = z.object({
  animeId: z.string().min(1).max(200),
  title: z.string().min(1).max(300),
  poster: z.string().max(500).nullable().optional(),
  type: z.string().max(50).nullable().optional(),
  totalEpisodes: z.number().int().min(0).max(10000).nullable().optional(),
  status: watchlistStatusSchema.default("PLANNING"),
});

export const watchlistPatchSchema = z
  .object({
    status: watchlistStatusSchema.optional(),
    watchedEpisodes: z.number().int().min(0).max(10000).optional(),
    totalEpisodes: z.number().int().min(0).max(10000).nullable().optional(),
  })
  .strict();

/* ── AniList ──────────────────────────────────────────────────────────────────── */

export const anilistConfirmSchema = z.object({
  providerId: z.string().min(1).max(200),
  anilistId: z.number().int().positive(),
});

export const anilistSyncRequestSchema = z.object({
  /** Optionally restrict a manual sync to one provider anime. */
  providerId: z.string().min(1).max(200).optional(),
});

export const malConfirmSchema = z.object({
  providerId: z.string().min(1).max(200),
  malId: z.number().int().positive(),
});

export const malSyncRequestSchema = z.object({
  /** Optionally restrict a manual sync to one provider anime. */
  providerId: z.string().min(1).max(200).optional(),
});

/* ── Playback reports ─────────────────────────────────────────────────────── */

export const reportCategorySchema = z.enum([
  "VIDEO_WONT_PLAY",
  "WRONG_EPISODE",
  "SUBTITLE_ISSUE",
  "AUDIO_ISSUE",
  "INCORRECT_METADATA",
  "OTHER",
]);

export const playbackReportSchema = z.object({
  animeId: z.string().min(1).max(200),
  episodeId: z.string().min(1).max(200).nullable().optional(),
  episodeNumber: z.number().int().min(0).max(10000).nullable().optional(),
  category: reportCategorySchema,
  /** Free-text detail, optional, bounded so the store can't be flooded. */
  message: z.string().trim().max(1000).nullable().optional(),
  /** Server name that was playing, when known — helps triage. */
  server: z.string().max(100).nullable().optional(),
  category_audio: z.enum(["sub", "dub"]).nullable().optional(),
});

/* ── Import ───────────────────────────────────────────────────────────────── */

export const importApplySchema = z.object({
  previewToken: z.string().min(10).max(512),
});

export type ProgressInputSchema = z.infer<typeof progressSchema>;
