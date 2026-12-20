export type AppStatus = "WATCHING" | "PLANNING" | "COMPLETED" | "ON_HOLD" | "DROPPED";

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

const TERMINAL: ReadonlySet<MalStatus> = new Set(["completed", "dropped", "on_hold"]);

export function isTerminalMalStatus(status: MalStatus): boolean {
  return TERMINAL.has(status);
}

export function shouldApplyAutoMalStatus(
  currentOnMal: MalStatus | null,
  desired: MalStatus,
  userInitiated: boolean,
): boolean {
  if (userInitiated) return true;
  if (currentOnMal === "completed") return desired === "completed";
  if (currentOnMal === "dropped" || currentOnMal === "on_hold") {
    return desired === "watching" || desired === "completed" || desired === "dropped" || desired === currentOnMal;
  }
  return true;
}

export function normalizeProgress(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

interface MalProgressSnapshot {
  status: MalStatus;
  numWatchedEpisodes: number;
}

export function buildMalProgressSnapshot(status: AppStatus, watchedEpisodes: number): MalProgressSnapshot {
  return { status: toMalStatus(status), numWatchedEpisodes: normalizeProgress(watchedEpisodes) };
}
