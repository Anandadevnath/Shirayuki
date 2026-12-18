/**
 * AniList list-status translation. Kept as a pure table so the sync service
 * can't send an invalid status — AniList's MediaListStatus enum only accepts
 * these exact values (verified against the AniList GraphQL schema).
 *
 * Leaf module: no imports — safe under `node --test`.
 */

/** App/watchlist statuses (shared with the watchlist module). */
export type AppStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

/** The only values AniList's `MediaListStatus` enum accepts. */
export const ANILIST_STATUSES = ["CURRENT", "PLANNING", "COMPLETED", "DROPPED", "PAUSED", "REPEATING"] as const;
export type AniListStatus = (typeof ANILIST_STATUSES)[number];

const TO_ANILIST: Record<AppStatus, AniListStatus> = {
  WATCHING: "CURRENT",
  PLANNING: "PLANNING",
  COMPLETED: "COMPLETED",
  ON_HOLD: "PAUSED",
  DROPPED: "DROPPED",
};

const FROM_ANILIST: Record<AniListStatus, AppStatus> = {
  CURRENT: "WATCHING",
  PLANNING: "PLANNING",
  COMPLETED: "COMPLETED",
  PAUSED: "ON_HOLD",
  DROPPED: "DROPPED",
  // REPEATING is a rewatch of a completed/current title → treat as watching.
  REPEATING: "WATCHING",
};

export function toAniListStatus(status: AppStatus): AniListStatus {
  return TO_ANILIST[status];
}

export function fromAniListStatus(status: AniListStatus): AppStatus {
  return FROM_ANILIST[status];
}

export function isAniListStatus(value: string): value is AniListStatus {
  return (ANILIST_STATUSES as readonly string[]).includes(value);
}

/**
 * Terminal statuses we must never silently downgrade: if AniList already says
 * the user completed/dropped/paused a title, an automatic "CURRENT" write must
 * not overwrite it. Manual user action may still change it.
 */
const TERMINAL: ReadonlySet<AniListStatus> = new Set(["COMPLETED", "DROPPED", "PAUSED"]);

export function isTerminalAniListStatus(status: AniListStatus): boolean {
  return TERMINAL.has(status);
}

/**
 * Should an automatic (non-user-initiated) sync write be applied?
 * @param currentOnAniList the status AniList currently reports (null if unknown).
 */
export function shouldApplyAutoStatus(
  currentOnAniList: AniListStatus | null,
  desired: AniListStatus,
  userInitiated: boolean,
): boolean {
  if (userInitiated) return true;
  if (currentOnAniList && isTerminalAniListStatus(currentOnAniList)) return false;
  return true;
}

/** Clamp a watched-episode count to a sane non-negative integer. */
export function normalizeProgress(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

/**
 * A progress snapshot to push. Only ever carries the low-risk fields we're
 * allowed to touch: status + progress. Score/notes/private flags are NEVER
 * included here.
 */
export interface ProgressSnapshot {
  status: AniListStatus;
  progress: number;
}

export function buildProgressSnapshot(status: AppStatus, watchedEpisodes: number): ProgressSnapshot {
  return { status: toAniListStatus(status), progress: normalizeProgress(watchedEpisodes) };
}
