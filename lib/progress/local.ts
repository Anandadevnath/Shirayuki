import { canonicalEpisodeId } from "@/lib/utils/episode";
import { isSafeStorageKey, parseStorageRecord, safeFiniteNumber } from "@/lib/storage/sanitize";

export interface WatchEntry {
  animeId: string;
  title: string;
  poster: string | null;
  episodeId: string;
  episodeNumber: number;
  category: string;
  server: string;
  seconds: number;
  duration: number;
  updatedAt: number;
}

const KEY = "shirayuki:progress:v2";

function read(): Record<string, WatchEntry> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = parseStorageRecord(localStorage.getItem(KEY));
    const clean: Record<string, WatchEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (/^\d+$/.test(k)) continue;
      if (!v || typeof v !== "object" || Array.isArray(v)) continue;
      const e = v as Partial<WatchEntry>;
      if (typeof e.animeId !== "string" || typeof e.episodeId !== "string" || typeof e.title !== "string") continue;
      clean[k] = {
        animeId: e.animeId,
        title: e.title,
        poster: typeof e.poster === "string" ? e.poster : null,
        episodeId: canonicalEpisodeId(e.animeId, e.episodeId, safeFiniteNumber(e.episodeNumber)),
        episodeNumber: safeFiniteNumber(e.episodeNumber),
        category: typeof e.category === "string" ? e.category : "",
        server: typeof e.server === "string" ? e.server : "",
        seconds: safeFiniteNumber(e.seconds),
        duration: safeFiniteNumber(e.duration),
        updatedAt: safeFiniteNumber(e.updatedAt),
      };
    }
    return clean;
  } catch {
    return {};
  }
}

function write(map: Record<string, WatchEntry>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
  }
}

export function saveProgress(entry: WatchEntry) {
  if (!isSafeStorageKey(entry.animeId) || /^\d+$/.test(entry.animeId)) return;
  const map = read();
  map[entry.animeId] = entry;
  write(map);
}

export function getProgress(animeId: string): WatchEntry | null {
  return read()[animeId] ?? null;
}

export function getEpisodeSeconds(episodeId: string): number {
  const map = read();
  for (const e of Object.values(map)) {
    if (e.episodeId === episodeId) return e.seconds;
  }
  return 0;
}

export function listProgress(): WatchEntry[] {
  return Object.values(read())
    .filter((e) => e.duration > 0 && e.seconds / e.duration < 0.97)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function removeProgress(animeId: string) {
  const map = read();
  delete map[animeId];
  write(map);
}
