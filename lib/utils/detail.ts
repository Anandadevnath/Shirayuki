import type {
  AnimeCardModel,
  ScheduleItem,
  ScheduleModel,
} from "../providers/types";

export function isAiringStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  if (s.includes("finished") || s.includes("not yet") || s.includes("upcoming")) return false;
  return s.includes("airing") || s.includes("ongoing");
}

export function isUnreleased(status: string | null | undefined): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  return s.includes("not yet") || s.includes("upcoming");
}

export function yearFromAired(aired: string | null | undefined): string | null {
  if (!aired) return null;
  const m = aired.match(/\b(19|20)\d{2}\b/);
  return m ? m[0] : null;
}

export function formatDuration(duration: number | null | undefined): string | null {
  if (duration == null || !Number.isFinite(duration) || duration <= 0) return null;
  return `${duration} min`;
}

const WEEKDAY_INDEX: Record<string, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

function scheduleSortKey(i: ScheduleItem): [number, number, string] {
  const day = i.weekday ? WEEKDAY_INDEX[i.weekday.toLowerCase()] : undefined;
  const hasTime = i.airTime != null;
  const hasDay = day !== undefined;
  const tier = hasTime && hasDay ? 0 : hasDay ? 1 : 2;
  return [tier, hasDay ? day : 99, i.airTime ?? ""];
}

export function airingNow(
  schedule: ScheduleModel,
  excludeId: string,
  limit = 20,
): ScheduleItem[] {
  const seen = new Set<string>();
  const pool: ScheduleItem[] = [];
  const add = (i: ScheduleItem) => {
    if (!i.id || i.id === excludeId || seen.has(i.id)) return;
    seen.add(i.id);
    pool.push(i);
  };
  const weekItems: ScheduleItem[] = [];
  for (const w of schedule.week ?? []) {
    for (const i of w.items ?? []) weekItems.push({ ...i, weekday: i.weekday ?? w.day });
  }
  for (const i of weekItems) add(i);
  for (const i of schedule.airing ?? []) add(i);
  return pool.sort((a, b) => cmpKey(a, b)).slice(0, limit);
}

export function recentlyAired(
  schedule: ScheduleModel,
  excludeId: string,
  limit = 14,
): ScheduleItem[] {
  return airingNow(schedule, excludeId, limit);
}

function cmpKey(a: ScheduleItem, b: ScheduleItem): number {
  const ka = scheduleSortKey(a);
  const kb = scheduleSortKey(b);
  for (let i = 0; i < ka.length; i++) {
    const va = ka[i] as string | number;
    const vb = kb[i] as string | number;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function scheduleItemToCard(i: ScheduleItem): AnimeCardModel {
  return {
    id: i.id,
    title: i.title,
    jname: i.jname,
    poster: i.poster,
    type: i.type,
    episodes: { sub: null, dub: null },
    airingTime: i.airTime ?? i.weekday ?? null,
    episodeNumber: null,
  };
}
