/**
 * Prisma → API DTO serializers. This is the ONLY place raw DB rows become
 * client-visible objects, so it is the single choke point that guarantees
 * secrets (passwordHash, encrypted AniList tokens, token hashes) never leak.
 *
 * Leaf module: pure functions over plain shapes — safe under `node --test`.
 */

export interface UserSettingsRow {
  userId: string;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  website: string | null;
  avatarUrl: string | null;
  resumePlayback: boolean;
  autoSkipIntro: boolean;
  autoSkipOutro: boolean;
  autoPlayNext: boolean;
  seekInterval: number;
  preferredQuality: string;
  preferredCategory: string;
  defaultVolume: number;
  startMuted: boolean;
  playbackRate: number;
  captionsEnabled: boolean;
  theme: string;
  reduceMotion: boolean;
  trackingEnabled: boolean;
  completionThreshold: number;
  autoManageWatchlist: boolean;
  autoRemoveCompleted: boolean;
  browserNotifications: boolean;
  notifyNewEpisodes: boolean;
  notifySyncErrors: boolean;
  onboardedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PublicUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  image: string | null;
  hasPassword: boolean;
  createdAt: string;
}

export interface AccountRow {
  id: string;
  email: string;
  emailVerified: Date | null;
  name: string | null;
  image: string | null;
  passwordHash: string | null;
  createdAt: Date;
}

export function serializeUser(row: AccountRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    emailVerified: row.emailVerified !== null,
    name: row.name,
    image: row.image,
    hasPassword: Boolean(row.passwordHash),
    createdAt: row.createdAt.toISOString(),
  };
}

export interface PublicSettingsDto {
  profile: {
    username: string | null;
    displayName: string | null;
    bio: string | null;
    website: string | null;
    avatarUrl: string | null;
  };
  playback: {
    resumePlayback: boolean;
    autoSkipIntro: boolean;
    autoSkipOutro: boolean;
    autoPlayNext: boolean;
    seekInterval: number;
    preferredQuality: string;
    preferredCategory: string;
    defaultVolume: number;
    startMuted: boolean;
    playbackRate: number;
    captionsEnabled: boolean;
  };
  general: { theme: string; reduceMotion: boolean };
  tracking: {
    trackingEnabled: boolean;
    completionThreshold: number;
    autoManageWatchlist: boolean;
    autoRemoveCompleted: boolean;
  };
  notifications: {
    browserNotifications: boolean;
    notifyNewEpisodes: boolean;
    notifySyncErrors: boolean;
  };
  onboarded: boolean;
  updatedAt: string;
}

/** Flatten a settings row into the grouped DTO the settings UI consumes. */
export function serializeSettings(row: UserSettingsRow): PublicSettingsDto {
  return {
    profile: {
      username: row.username,
      displayName: row.displayName,
      bio: row.bio,
      website: row.website,
      avatarUrl: row.avatarUrl,
    },
    playback: {
      resumePlayback: row.resumePlayback,
      autoSkipIntro: row.autoSkipIntro,
      autoSkipOutro: row.autoSkipOutro,
      autoPlayNext: row.autoPlayNext,
      seekInterval: row.seekInterval,
      preferredQuality: row.preferredQuality,
      preferredCategory: row.preferredCategory,
      defaultVolume: row.defaultVolume,
      startMuted: row.startMuted,
      playbackRate: row.playbackRate,
      captionsEnabled: row.captionsEnabled,
    },
    general: { theme: row.theme, reduceMotion: row.reduceMotion },
    tracking: {
      trackingEnabled: row.trackingEnabled,
      completionThreshold: row.completionThreshold,
      autoManageWatchlist: row.autoManageWatchlist,
      autoRemoveCompleted: row.autoRemoveCompleted,
    },
    notifications: {
      browserNotifications: row.browserNotifications,
      notifyNewEpisodes: row.notifyNewEpisodes,
      notifySyncErrors: row.notifySyncErrors,
    },
    onboarded: row.onboardedAt !== null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface WatchHistoryRowLike {
  animeId: string;
  title: string;
  poster: string | null;
  episodeId: string;
  episodeNumber: number;
  category: string;
  server: string;
  seconds: number;
  duration: number;
  updatedAt: Date;
}

export function serializeHistory(row: WatchHistoryRowLike) {
  return {
    animeId: row.animeId,
    title: row.title,
    poster: row.poster,
    episodeId: row.episodeId,
    episodeNumber: row.episodeNumber,
    category: row.category,
    server: row.server,
    seconds: row.seconds,
    duration: row.duration,
    progressPct: row.duration > 0 ? Math.min(100, (row.seconds / row.duration) * 100) : 0,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface TrackerConnectionRowLike {
  provider: string;
  trackerUserId: string | null;
  trackerUsername: string | null;
  scope: string | null;
  expiresAt: Date | null;
  revoked: boolean;
  lastSyncAt: Date | null;
  createdAt: Date;
}

/** NEVER includes accessTokenEnc / refreshTokenEnc. */
export function serializeTrackerConnection(row: TrackerConnectionRowLike) {
  const expiresAt = row.expiresAt;
  const expired = expiresAt !== null && expiresAt.getTime() <= Date.now();
  return {
    provider: row.provider,
    connected: !row.revoked,
    needsReconnect: row.revoked || expired,
    trackerUserId: row.trackerUserId,
    trackerUsername: row.trackerUsername,
    scope: row.scope,
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    lastSyncAt: row.lastSyncAt ? row.lastSyncAt.toISOString() : null,
    connectedAt: row.createdAt.toISOString(),
  };
}

export interface SyncJobRowLike {
  id: string;
  operation: string;
  status: string;
  attempts: number;
  nextRetryAt: Date | null;
  lastError: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

/** Job DTO — drops leaseOwner/leaseExpiresAt/idempotencyKey (internal only). */
export function serializeSyncJob(row: SyncJobRowLike) {
  return {
    id: row.id,
    operation: row.operation,
    status: row.status,
    attempts: row.attempts,
    nextRetryAt: row.nextRetryAt ? row.nextRetryAt.toISOString() : null,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}
