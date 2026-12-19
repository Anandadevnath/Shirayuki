import { withTimeout, getSchedule } from "@/lib/api";
import type { ScheduleItem } from "@/lib/providers/types";
import { NextEpisodeCard } from "./NextEpisodeCard";

export async function NextEpisodeSection({ animeId }: { animeId: string }) {
  const scheduleRes = await withTimeout(getSchedule(), 8_000, "schedule");
  if (!scheduleRes.ok) return null;

  const schedule = scheduleRes.data;
  const match: ScheduleItem | null =
    schedule.week.flatMap((w) => w.items).find((i) => i.id === animeId) ??
    schedule.airing.find((i) => i.id === animeId) ??
    null;

  return <NextEpisodeCard item={match} />;
}
