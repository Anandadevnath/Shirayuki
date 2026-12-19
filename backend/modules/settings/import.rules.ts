import { z } from "zod";
import { createHash } from "node:crypto";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function hasPrototypePollution(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasPrototypePollution);
  for (const [k, v] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(k)) return true;
    if (hasPrototypePollution(v)) return true;
  }
  return false;
}

const watchlistEntrySchema = z.object({
  animeId: z.string().min(1).max(200),
  title: z.string().min(1).max(300),
  status: z.enum(["WATCHING", "PLANNING", "COMPLETED", "ON_HOLD", "DROPPED"]).optional(),
  watchedEpisodes: z.number().int().min(0).max(10000).optional(),
  totalEpisodes: z.number().int().min(0).max(10000).nullable().optional(),
});

const historyEntrySchema = z.object({
  animeId: z.string().min(1).max(200),
  title: z.string().min(1).max(300).optional(),
  episodeId: z.string().min(1).max(200).optional(),
  episodeNumber: z.number().int().min(0).max(10000).optional(),
  seconds: z.number().min(0).optional(),
  duration: z.number().min(0).optional(),
});

export const importPayloadSchema = z.object({
  version: z.number().int().positive().max(100).optional(),
  exportedAt: z.string().optional(),
  watchlist: z.array(watchlistEntrySchema).max(5000).optional(),
  history: z.array(historyEntrySchema).max(5000).optional(),
});

type ImportPayload = z.infer<typeof importPayloadSchema>;

interface ExistingState {
  watchlistIds: Set<string>;
  historyIds: Set<string>;
}

interface ChangeSet {
  watchlist: { add: string[]; update: string[]; skip: string[]; conflict: string[] };
  history: { add: string[]; skip: string[] };
  totals: { add: number; update: number; skip: number; conflict: number };
}

export function computeChangeSet(payload: ImportPayload, existing: ExistingState): ChangeSet {
  const cs: ChangeSet = {
    watchlist: { add: [], update: [], skip: [], conflict: [] },
    history: { add: [], skip: [] },
    totals: { add: 0, update: 0, skip: 0, conflict: 0 },
  };

  const seenWatchlist = new Set<string>();
  for (const entry of payload.watchlist ?? []) {
    if (seenWatchlist.has(entry.animeId)) {
      cs.watchlist.conflict.push(entry.animeId);
      cs.totals.conflict += 1;
      continue;
    }
    seenWatchlist.add(entry.animeId);
    if (existing.watchlistIds.has(entry.animeId)) {
      cs.watchlist.update.push(entry.animeId);
      cs.totals.update += 1;
    } else {
      cs.watchlist.add.push(entry.animeId);
      cs.totals.add += 1;
    }
  }

  const seenHistory = new Set<string>();
  for (const entry of payload.history ?? []) {
    if (seenHistory.has(entry.animeId)) {
      cs.history.skip.push(entry.animeId);
      cs.totals.skip += 1;
      continue;
    }
    seenHistory.add(entry.animeId);
    if (existing.historyIds.has(entry.animeId)) {
      cs.history.skip.push(entry.animeId);
      cs.totals.skip += 1;
    } else {
      cs.history.add.push(entry.animeId);
      cs.totals.add += 1;
    }
  }

  return cs;
}

export function payloadHash(payload: ImportPayload): string {
  return createHash("sha256").update(stableStringify(payload)).digest("hex");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}
