import { AUTO_STATUS } from "../../config/constants.ts";

export type WatchlistStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";
export type StatusSource = "manual" | "auto";

export interface WatchlistRow {
  status: WatchlistStatus;
  statusSource: StatusSource;
  watchedEpisodes: number;
  totalEpisodes: number | null;
  lastWatchedEp: number | null;
}

export function onPlaybackStart(row: WatchlistRow | null, positionSec?: number): WatchlistRow | null {
  const committed = positionSec === undefined || positionSec >= AUTO_STATUS.COMMIT_SECONDS;
  if (!row) {
    return {
      status: committed ? "WATCHING" : "PLANNING",
      statusSource: "auto",
      watchedEpisodes: 0,
      totalEpisodes: null,
      lastWatchedEp: null,
    };
  }
  if (row.statusSource === "manual" || !committed) return row;
  if (row.status === "PLANNING" || row.status === "ON_HOLD" || row.status === "DROPPED") {
    return { ...row, status: "WATCHING" };
  }
  return row;
}

export function onIdle(row: WatchlistRow, idleDays: number): WatchlistStatus | null {
  if (row.statusSource !== "auto") return null;
  if (row.status !== "WATCHING" && row.status !== "ON_HOLD") return null;
  if (idleDays >= AUTO_STATUS.DROP_AFTER_DAYS) return "DROPPED";
  if (row.status === "WATCHING" && idleDays >= AUTO_STATUS.HOLD_AFTER_DAYS) return "ON_HOLD";
  return null;
}

interface EpisodeCompletionUpdate {
  next: WatchlistRow;
  changed: boolean;
}

export function onEpisodeCompleted(
  row: WatchlistRow,
  episodeNumber: number,
): EpisodeCompletionUpdate {
  const watchedEpisodes = Math.max(row.watchedEpisodes, Math.max(0, Math.floor(episodeNumber)));
  const lastWatchedEp = Math.max(row.lastWatchedEp ?? 0, Math.floor(episodeNumber));

  let status = row.status;
  let changed = watchedEpisodes !== row.watchedEpisodes || lastWatchedEp !== (row.lastWatchedEp ?? 0);

  const knownTotal = typeof row.totalEpisodes === "number" && row.totalEpisodes > 0;
  const autoEligible = row.statusSource === "auto" && (row.status === "WATCHING" || row.status === "PLANNING");

  if (autoEligible && knownTotal && watchedEpisodes >= row.totalEpisodes!) {
    if (status !== "COMPLETED") {
      status = "COMPLETED";
      changed = true;
    }
  } else if (autoEligible && status === "PLANNING") {
    status = "WATCHING";
    changed = true;
  }

  return {
    next: { ...row, status, watchedEpisodes, lastWatchedEp, statusSource: row.statusSource },
    changed,
  };
}

export function onManualStatusChange(row: WatchlistRow, status: WatchlistStatus): WatchlistRow {
  return { ...row, status, statusSource: "manual" };
}

export function shouldAutoAdd(row: WatchlistRow | null, enabled: boolean): boolean {
  return enabled && row === null;
}
