import { CalendarDays } from "lucide-react";
import type { ScheduleModel, ScheduleWeekday } from "@/lib/providers/types";
import { SectionHeader } from "@/components/common/SectionHeader";
import { ScheduleCalendar } from "@/components/schedule/ScheduleCalendar";
import { WEEK_ORDER } from "@/lib/utils/schedule";

export function ReleaseSchedule({ data }: { data: ScheduleModel }) {
  const byDay = new Map(data.week.map((b) => [b.day, b.items]));

  if (![...byDay.values()].some((items) => items.length > 0)) return null;

  const days: ScheduleWeekday[] = WEEK_ORDER.map((day) => ({
    day,
    items: byDay.get(day) ?? [],
  }));

  return (
    <section>
      <SectionHeader
        title="Release Calendar"
        icon={<CalendarDays className="size-5" />}
        href="/schedule"
        seeAllLabel="Full schedule"
      />
      <ScheduleCalendar days={days} autoRotate />
    </section>
  );
}

