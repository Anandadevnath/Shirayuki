import { saveProgress, type WatchEntry } from "@/lib/progress/local";

interface TrackingContext {
  enabled: boolean;
}

let context: TrackingContext = { enabled: false };

export function setTrackingContext(next: TrackingContext): void {
  context = next;
}

function isTrackingEnabled(): boolean {
  return context.enabled && typeof window !== "undefined";
}

function post(path: string, body: unknown, keepalive = false): void {
  try {
    void fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    }).catch(() => {});
  } catch {
  }
}

function progressBody(entry: WatchEntry) {
  return {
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
  };
}

export function recordProgress(entry: WatchEntry): void {
  saveProgress(entry);

  if (!isTrackingEnabled()) return;
  post("/api/history/progress", progressBody(entry));
}

export function flushProgress(entry: WatchEntry): void {
  if (!isTrackingEnabled()) return;
  post("/api/history/progress", progressBody(entry), true);
}

type MirrorStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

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

export function mirrorWatchlistRemove(animeId: string): void {
  if (!isTrackingEnabled()) return;
  try {
    void fetch(`/api/watchlist/${encodeURIComponent(animeId)}`, { method: "DELETE" }).catch(() => {});
  } catch {
  }
}

