/**
 * Watchlist auto-management rules (§6). Pure decision logic so the service is a
 * thin shell and the "never auto-complete an ongoing title" rule is pinned by
 * tests.
 *
 * Leaf module: no imports — safe under `node --test`.
 */

export type WatchlistStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";
export type StatusSource = "manual" | "auto";

export interface WatchlistRow {
  status: WatchlistStatus;
  statusSource: StatusSource;
  watchedEpisodes: number;
  totalEpisodes: number | null; // null = unknown to the provider (ongoing/TBD)
  lastWatchedEp: number | null;
}

/**
 * On first meaningful playback, move a PLANNING (never-touched) entry to
 * WATCHING. Never touches a manual status or any non-planning status.
 */
export function onPlaybackStart(row: WatchlistRow | null): WatchlistRow | null {
  if (!row) return { status: "WATCHING", statusSource: "auto", watchedEpisodes: 0, totalEpisodes: null, lastWatchedEp: null };
  if (row.statusSource === "manual") return row;
  if (row.status === "PLANNING") return { ...row, status: "WATCHING" };
  return row;
}

export interface EpisodeCompletionUpdate {
  next: WatchlistRow;
  changed: boolean;
}

/**
 * Apply one episode completion to a watchlist row.
 *
 * Rules:
 *  · manual status is NEVER overwritten by auto events (only watchedEpisodes
 *    and lastWatchedEp advance),
 *  · watchedEpisodes only ever increases,
 *  · a WATCHING entry is auto-completed ONLY when totalEpisodes is known,
 *    reliable (> 0) and fully watched. Ongoing/unknown-length → stays WATCHING.
 */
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
    // First completion on an untouched entry → watching.
    status = "WATCHING";
    changed = true;
  }

  return {
    next: { ...row, status, watchedEpisodes, lastWatchedEp, statusSource: row.statusSource },
    changed,
  };
}

/**
 * A manual status change wins permanently: it flips statusSource to 'manual' so
 * later auto events cannot overwrite it.
 */
export function onManualStatusChange(row: WatchlistRow, status: WatchlistStatus): WatchlistRow {
  return { ...row, status, statusSource: "manual" };
}

/** Whether the wrapper should ADD a new row for an anime on first playback. */
export function shouldAutoAdd(row: WatchlistRow | null, enabled: boolean): boolean {
  return enabled && row === null;
}
