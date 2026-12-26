"use client";

import { useMemo } from "react";
import type { ScheduleModel, ScheduleWeekday } from "@/lib/providers/types";
import { Grid } from "@/components/anime/Grid";
import { SectionHeader } from "@/components/common/SectionHeader";
import { ScheduleCalendar, ScheduleItemRow } from "@/components/schedule/ScheduleCalendar";
import { scheduleItemToCard } from "@/lib/utils/detail";
import { Stagger } from "@/components/motion/Stagger";

export function ScheduleBoard({
  schedule,
  orderedWeek,
}: {
  schedule: ScheduleModel;
  orderedWeek: ScheduleWeekday[];
}) {
  const week = orderedWeek.map((b) => ({ day: b.day, items: b.items }));
  const minYear = new Date().getUTCFullYear() - 1;
  const upcoming = useMemo(
    () =>
      schedule.upcoming
        .filter((it) => !it.premiereDate || Number(it.premiereDate.slice(0, 4)) >= minYear)
        .sort((a, b) => (a.premiereDate ?? "9999").localeCompare(b.premiereDate ?? "9999")),
    [schedule.upcoming, minYear],
  );
  const airing = schedule.airing;

  const airingCards = useMemo(() => airing.map(scheduleItemToCard), [airing]);

  const hasWeek = schedule.week.some((b) => b.items.length > 0);
  const hasUpcoming = upcoming.length > 0;
  const hasAiring = schedule.airing.length > 0;

  return (
    <div className="flex flex-col gap-[var(--space-section)]">
      {hasWeek && (
        <section>
          <SectionHeader title="This week" />
          <ScheduleCalendar days={week} />
        </section>
      )}

      {hasUpcoming && (
        <section>
          <SectionHeader title="Coming soon" />
          <Stagger variant="side" items=":scope > .grid > *">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {upcoming.map((it) => (
                <ul key={it.id} className="rounded-[var(--radius-sm)] border border-line/70 bg-surface/40">
                  <ScheduleItemRow it={it} />
                </ul>
              ))}
            </div>
          </Stagger>
        </section>
      )}

      {hasAiring && (
        <section>
          <SectionHeader
            title="Currently airing"
            href="/category/top-airing"
            seeAllLabel="More"
          />
          <Grid items={airingCards} />
        </section>
      )}
    </div>
  );
}
