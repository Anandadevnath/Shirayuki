import type { SeasonModel } from "@/lib/providers/types";

const rank = (s: SeasonModel) => s.order ?? (s.season ?? 0) * 10 + (s.part ?? 0);

export function orderSeasons(items: SeasonModel[]): SeasonModel[] {
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export type WatchStatus = "watched" | "current" | "next" | "start" | "upcoming";

export function nextUpIndex(ordered: SeasonModel[], isDone: (id: string) => boolean): number {
  const cur = ordered.findIndex((s) => s.isCurrent);
  const from = cur >= 0 ? cur + 1 : 0;
  for (let i = from; i < ordered.length; i++) {
    const s = ordered[i];
    if (s && !isDone(s.id)) return i;
  }
  return -1;
}
