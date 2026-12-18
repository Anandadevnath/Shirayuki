/**
 * Client tracking layer (§Model, §12). The single place the browser mirrors
 * local state to the server.
 *
 * Design rules (non-negotiable):
 *  · ALWAYS write local state first (current behavior preserved) and dispatch
 *    the existing window events, so no render path depends on the network and
 *    mounted buttons keep updating.
 *  · Mirror to the server ONLY when a session exists and tracking is on.
 *  · All network I/O is fire-and-forget, throttled, and silently tolerates
 *    failure — playback must never block on it.
 */

import { saveProgress, type WatchEntry } from "@/lib/progress/local";

const PROGRESS_INTERVAL_MS = 5_000;
const TRACKING_EVENT = "shirayuki:tracking";

export interface TrackingContext {
  /** Whether the user is signed in AND tracking is enabled server-side. */
  enabled: boolean;
}

let context: TrackingContext = { enabled: false };

/** Set by the app once the session + settings are known. */
export function setTrackingContext(next: TrackingContext): void {
  context = next;
}

export function isTrackingEnabled(): boolean {
  return context.enabled && typeof window !== "undefined";
}

function post(path: string, body: unknown, keepalive = false): void {
  // Fire-and-forget: never awaited, never throws into the caller.
  try {
    void fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    }).catch(() => {});
  } catch {
    /* offline / aborted — local state already holds the truth */
  }
}

/**
 * Record progress. Writes locally (preserving the current continue-watching
 * behavior + events), then mirrors to the server when tracking is enabled.
 * The caller already throttles to the 5s cadence.
 */
export function recordProgress(entry: WatchEntry): void {
  // 1. Local-first — unchanged from today.
  saveProgress(entry);

  // 2. Mirror to the server when signed in + tracking on.
  if (!isTrackingEnabled()) return;
  post("/api/history/progress", {
    animeId: entry.animeId,
    episodeId: entry.episodeId,
    episodeNumber: entry.episodeNumber,
    title: entry.title,
    poster: entry.poster,
    category: entry.category === "dub" ? "dub" : "sub",
    server: entry.server,
    positionSec: entry.seconds,
    durationSec: entry.duration,
    updatedAt: entry.updatedAt,
  });
}

/**
 * Flush the CURRENT position with `keepalive` on unload — the interval write may
 * not have fired for the last few seconds of playback.
 */
export function flushProgress(entry: WatchEntry): void {
  if (!isTrackingEnabled()) return;
  post(
    "/api/history/progress",
    {
      animeId: entry.animeId,
      episodeId: entry.episodeId,
      episodeNumber: entry.episodeNumber,
      title: entry.title,
      poster: entry.poster,
      category: entry.category === "dub" ? "dub" : "sub",
      server: entry.server,
      positionSec: entry.seconds,
      durationSec: entry.duration,
      updatedAt: entry.updatedAt,
    },
    true,
  );
}

/**
 * Fetch resume position from the server (when enabled). Falls back to the
 * caller's local value on any failure so the player still resumes.
 */
export async function fetchServerResume(
  episodeId: string,
  fallbackSeconds: number,
): Promise<number> {
  if (!isTrackingEnabled()) return fallbackSeconds;
  try {
    const res = await fetch(`/api/history?episode=${encodeURIComponent(episodeId)}`, { cache: "no-store" });
    if (!res.ok) return fallbackSeconds;
    const json = (await res.json()) as { positionSec?: number };
    return typeof json.positionSec === "number" && json.positionSec > 5 ? json.positionSec : fallbackSeconds;
  } catch {
    return fallbackSeconds;
  }
}

/** Manual "mark watched" (server-backed when enabled). */
export function markWatched(entry: {
  animeId: string;
  episodeId: string;
  episodeNumber: number;
  title?: string | null;
  poster?: string | null;
}): void {
  if (!isTrackingEnabled()) return;
  post("/api/history/episode/watched", entry);
}

type MirrorStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

/**
 * Mirror a watchlist status change to the server (when signed in + tracking on).
 * Local state is written by the caller FIRST (via lib/watchlist/local), so this
 * is purely additive — a failed mirror never loses the user's local choice.
 * `POST /api/watchlist` upserts (creates or updates), so this covers both
 * "add to list" and "change status".
 */
export function mirrorWatchlistStatus(entry: {
  animeId: string;
  title: string;
  poster?: string | null;
  type?: string | null;
  status: MirrorStatus;
}): void {
  if (!isTrackingEnabled()) return;
  post("/api/watchlist", entry);
}

/** Mirror a removal from the list (server-backed when enabled). */
export function mirrorWatchlistRemove(animeId: string): void {
  if (!isTrackingEnabled()) return;
  try {
    void fetch(`/api/watchlist/${encodeURIComponent(animeId)}`, { method: "DELETE" }).catch(() => {});
  } catch {
    /* offline — local removal already applied */
  }
}

/** Merge the anonymous local progress into the account (one-time on sign-in). */
export async function mergeLocalProgress(entries: WatchEntry[]): Promise<void> {
  if (!isTrackingEnabled() || entries.length === 0) return;
  for (const e of entries) {
    await fetch("/api/history/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        animeId: e.animeId,
        episodeId: e.episodeId,
        episodeNumber: e.episodeNumber,
        title: e.title,
        poster: e.poster,
        category: e.category === "dub" ? "dub" : "sub",
        server: e.server,
        positionSec: e.seconds,
        durationSec: e.duration,
        updatedAt: e.updatedAt,
      }),
    }).catch(() => {});
  }
  window.dispatchEvent(new CustomEvent(TRACKING_EVENT));
}

/** Notify listeners that tracking state changed (e.g. after sign-in merge). */
export const TRACKING_CHANGED_EVENT = TRACKING_EVENT;

export { PROGRESS_INTERVAL_MS };
