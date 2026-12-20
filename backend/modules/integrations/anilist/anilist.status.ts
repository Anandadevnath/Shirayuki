export type AppStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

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

const TERMINAL: ReadonlySet<AniListStatus> = new Set(["COMPLETED", "DROPPED", "PAUSED"]);

export function isTerminalAniListStatus(status: AniListStatus): boolean {
  return TERMINAL.has(status);
}

export function shouldApplyAutoStatus(
  currentOnAniList: AniListStatus | null,
  desired: AniListStatus,
  userInitiated: boolean,
): boolean {
  if (userInitiated) return true;
  if (currentOnAniList === "COMPLETED") return desired === "COMPLETED";
  if (currentOnAniList === "DROPPED" || currentOnAniList === "PAUSED") {
    return desired === "CURRENT" || desired === "COMPLETED" || desired === "DROPPED" || desired === currentOnAniList;
  }
  return true;
}

export function normalizeProgress(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

interface ProgressSnapshot {
  status: AniListStatus;
  progress: number;
}

export function buildProgressSnapshot(status: AppStatus, watchedEpisodes: number): ProgressSnapshot {
  return { status: toAniListStatus(status), progress: normalizeProgress(watchedEpisodes) };
}
