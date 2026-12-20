import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);

const httpUrl = (msg: string, max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .url(msg)
    .refine((v) => /^https?:\/\//i.test(v), msg);

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(200, "Password must be at most 200 characters.");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z.string().trim().max(60, "Display name must be 60 characters or fewer.").optional(),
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

const hexColor = /^#[0-9a-fA-F]{6}$/;

export const settingsPatchSchema = z
  .object({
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
    theme: z.enum(["dark", "light", "system"]).optional(),
    reduceMotion: z.boolean().optional(),
    trackingEnabled: z.boolean().optional(),
    completionThreshold: z.number().int().min(50).max(99).optional(),
    autoManageWatchlist: z.boolean().optional(),
    autoRemoveCompleted: z.boolean().optional(),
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
      .min(3, "Username must be at least 3 characters.")
      .max(30, "Username must be 30 characters or fewer.")
      .regex(/^[a-zA-Z0-9_-]+$/, "Use letters, numbers, dashes or underscores.")
      .optional(),
    displayName: z.string().trim().max(60, "Display name must be 60 characters or fewer.").optional(),
    bio: z.string().trim().max(500, "Bio must be 500 characters or fewer.").optional(),
    website: httpUrl("Enter a valid http(s) URL.", 300).optional().or(z.literal("")),
    avatarUrl: httpUrl("Enter a valid http(s) image URL.", 500).optional().or(z.literal("")),
    accentColor: z.string().regex(hexColor).optional(),
  })
  .strict();

export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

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

export const anilistConfirmSchema = z.object({
  providerId: z.string().min(1).max(200),
  anilistId: z.number().int().positive(),
});

export const anilistSyncRequestSchema = z.object({
  providerId: z.string().min(1).max(200).optional(),
});

export const malConfirmSchema = z.object({
  providerId: z.string().min(1).max(200),
  malId: z.number().int().positive(),
});

export const malSyncRequestSchema = z.object({
  providerId: z.string().min(1).max(200).optional(),
});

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
  message: z.string().trim().max(1000).nullable().optional(),
  server: z.string().max(100).nullable().optional(),
  category_audio: z.enum(["sub", "dub"]).nullable().optional(),
});
