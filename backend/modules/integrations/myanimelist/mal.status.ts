/**
 * MyAnimeList list-status translation. Kept as a pure table so the sync service
 * can't send an invalid status — MAL's `my_list_status` accepts only these exact
 * snake_case values (verified against the MAL API v2 reference).
 *
 * Leaf module: no imports — safe under `node --test`.
 */

/** App/watchlist statuses (shared with the watchlist module). */
export type AppStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

/** The only values MAL's `my_list_status` accepts. */
export const MAL_STATUSES = ["watching", "plan_to_watch", "completed", "on_hold", "dropped"] as const;
export type MalStatus = (typeof MAL_STATUSES)[number];

const TO_MAL: Record<AppStatus, MalStatus> = {
  WATCHING: "watching",
  PLANNING: "plan_to_watch",
  COMPLETED: "completed",
  ON_HOLD: "on_hold",
  DROPPED: "dropped",
};

const FROM_MAL: Record<MalStatus, AppStatus> = {
  watching: "WATCHING",
  plan_to_watch: "PLANNING",
  completed: "COMPLETED",
  on_hold: "ON_HOLD",
  dropped: "DROPPED",
};

export function toMalStatus(status: AppStatus): MalStatus {
  return TO_MAL[status];
}

export function fromMalStatus(status: MalStatus): AppStatus {
  return FROM_MAL[status];
}

export function isMalStatus(value: string): value is MalStatus {
  return (MAL_STATUSES as readonly string[]).includes(value);
}

/**
 * Terminal statuses we must never silently downgrade: if MAL already says the
 * user completed/dropped/on-hold a title, an automatic "watching" write must
 * not overwrite it. Manual user action may still change it.
 */
const TERMINAL: ReadonlySet<MalStatus> = new Set(["completed", "dropped", "on_hold"]);

export function isTerminalMalStatus(status: MalStatus): boolean {
  return TERMINAL.has(status);
}

/**
 * Should an automatic (non-user-initiated) sync write be applied?
 * @param currentOnMal the status MAL currently reports (null if unknown).
 */
export function shouldApplyAutoMalStatus(
  currentOnMal: MalStatus | null,
  desired: MalStatus,
  userInitiated: boolean,
): boolean {
  if (userInitiated) return true;
  if (currentOnMal && isTerminalMalStatus(currentOnMal)) return false;
  return true;
}

/** Clamp a watched-episode count to a sane non-negative integer. */
export function normalizeProgress(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

/**
 * A progress snapshot to push. Only ever carries the low-risk fields we're
 * allowed to touch: status + watched-episode count.
 */
export interface MalProgressSnapshot {
  status: MalStatus;
  numWatchedEpisodes: number;
}

export function buildMalProgressSnapshot(status: AppStatus, watchedEpisodes: number): MalProgressSnapshot {
  return { status: toMalStatus(status), numWatchedEpisodes: normalizeProgress(watchedEpisodes) };
}
