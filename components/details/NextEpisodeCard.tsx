import { CalendarClock } from "lucide-react";
import type { ScheduleItem } from "@/lib/providers/types";

export function NextEpisodeCard({ item }: { item: ScheduleItem | null }) {
  if (!item) return null;

  const hasEpisode = item.episodeNumber != null;
  const day = item.weekday ?? null;
  const when = [day, item.airTime].filter(Boolean).join(" · ");

  if (!hasEpisode && !when) return null;

  return (
    <div className="mb-4 flex items-start gap-2 rounded-sm border border-frost/25 bg-frost-soft/50 px-3 py-2.5">
      <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-frost" />
      <div className="min-w-0 text-xs">
        <p className="text-eyebrow text-frost">Next episode</p>
        <p className="mt-0.5 text-snow">
          {hasEpisode ? (
            <>
              <span className="font-semibold">{item.episodeNumber}</span>
              {when && <span className="font-accent text-muted"> · {when}</span>}
            </>
          ) : (
            <span className="font-accent text-muted">Airs {day}</span>
          )}
        </p>
      </div>
    </div>
  );
}
