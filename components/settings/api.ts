"use client";

/**
 * Typed fetch helpers for the settings surface. Same-origin only (CSP
 * `connect-src 'self'`), credentials included so the session cookie rides along.
 * All errors are surfaced as a small result object so components can render an
 * actionable message rather than throwing.
 */

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  /** Machine code from the server (e.g. NOT_CONFIGURED, EMAIL_NOT_CONFIGURED). */
  code?: string;
  disabled?: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
    const text = await res.text();
    const data = text ? (JSON.parse(text) as T & { error?: string; code?: string; disabled?: boolean }) : null;
    return {
      ok: res.ok,
      status: res.status,
      data: data as T,
      error: data?.error,
      code: data?.code,
      disabled: data?.disabled,
    };
  } catch {
    return { ok: false, status: 0, data: null, error: "Network error. Check your connection." };
  }
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

export interface PublicCapabilitiesResponse {
  database: boolean;
  auth: boolean;
  anilist: { configured: boolean };
  myanimelist: { configured: boolean };
  email: boolean;
  cron: boolean;
}

export interface SessionResponse {
  user?: { id?: string; email?: string | null; name?: string | null };
  expires?: string;
}

export interface PublicSettings {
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
