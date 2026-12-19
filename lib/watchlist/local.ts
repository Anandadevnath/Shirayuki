import { isSafeStorageKey, parseStorageRecord, safeFiniteNumber } from "../storage/sanitize.ts";

export type ListStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

export const LIST_STATUSES: { value: ListStatus; label: string }[] = [
  { value: "WATCHING", label: "Watching" },
  { value: "PLANNING", label: "Planned" },
  { value: "COMPLETED", label: "Watched" },
  { value: "ON_HOLD", label: "On-Hold" },
  { value: "DROPPED", label: "Dropped" },
];

export interface ListEntry {
  id: string;
  title: string;
  poster: string | null;
  type: string | null;
  status?: ListStatus;
  totalEpisodes?: number | null;
  addedAt: number;
}

const STATUS_VALUES = new Set<string>(LIST_STATUSES.map((s) => s.value));

function coerceStatus(v: unknown): ListStatus | undefined {
  return typeof v === "string" && STATUS_VALUES.has(v) ? (v as ListStatus) : undefined;
}

const KEY = "shirayuki:watchlist:v1";
export const WATCHLIST_EVENT = "shirayuki:watchlist";

function read(): Record<string, ListEntry> {
  if (typeof window === "undefined") return {};
  try {
    const parsed = parseStorageRecord(localStorage.getItem(KEY));
    const map: Record<string, ListEntry> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!v || typeof v !== "object" || Array.isArray(v)) continue;
      const e = v as Partial<ListEntry>;
      if (typeof e.id !== "string" || typeof e.title !== "string") continue;
      map[k] = {
        id: e.id,
        title: e.title,
        poster: typeof e.poster === "string" ? e.poster : null,
        type: typeof e.type === "string" ? e.type : null,
        status: coerceStatus(e.status),
        totalEpisodes:
          typeof e.totalEpisodes === "number" && Number.isFinite(e.totalEpisodes)
            ? e.totalEpisodes
            : null,
        addedAt: safeFiniteNumber(e.addedAt),
      };
    }
    return map;
  } catch {
    return {};
  }
}

function write(map: Record<string, ListEntry>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(WATCHLIST_EVENT));
  } catch {
  }
}

export function isInList(id: string): boolean {
  if (!isSafeStorageKey(id)) return false;
  return !!read()[id];
}

export function listWatchlist(): ListEntry[] {
  return Object.values(read()).sort((a, b) => b.addedAt - a.addedAt);
}

export function removeFromList(id: string) {
  if (!isSafeStorageKey(id)) return;
  const map = read();
  delete map[id];
  write(map);
}

export function toggleList(item: Omit<ListEntry, "addedAt">): boolean {
  if (!isSafeStorageKey(item.id)) return false;
  const map = read();
  if (map[item.id]) {
    delete map[item.id];
    write(map);
    return false;
  }
  map[item.id] = { ...item, addedAt: Date.now() };
  write(map);
  return true;
}

export function getStatus(id: string): ListStatus | null {
  if (!isSafeStorageKey(id)) return null;
  const entry = read()[id];
  if (!entry) return null;
  return entry.status ?? "WATCHING";
}

export function setStatus(
  item: Omit<ListEntry, "addedAt" | "status">,
  status: ListStatus,
): ListEntry | null {
  if (!isSafeStorageKey(item.id)) return null;
  const map = read();
  const existing = map[item.id];
  const next: ListEntry = {
    ...item,
    status,
    addedAt: existing?.addedAt ?? Date.now(),
  };
  map[item.id] = next;
  write(map);
  return next;
}
