import {
  Skeleton,
  SpotlightSkeleton,
  TrendingSkeleton,
  RankedGridSkeleton,
  LatestEpisodesSkeleton,
  PanelSkeleton,
  ScheduleSkeleton,
} from "@/components/ui/Skeleton";
import { revealDelay } from "@/lib/utils/reveal";

export default function Loading() {
  return (
    <div>
      <SpotlightSkeleton />
      <div className="section-stack relative z-10">
        <TrendingSkeleton />
        <LatestEpisodesSkeleton />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <PanelSkeleton key={i} rows={5} posterClass="h-[68px] w-[48px]" footer />
          ))}
        </div>

        <ScheduleSkeleton />

        <div className="grid grid-cols-1 items-stretch gap-x-6 gap-y-[var(--space-section)] lg:grid-cols-[minmax(0,1fr)_clamp(300px,24vw,340px)]">
          <section className="glass rounded-lg p-4 sm:p-5">
            <div className="mb-4 flex flex-col items-center gap-2.5">
              <div className="h-3 w-16 rounded bg-surface-2 shimmer-loop" />
              <div className="h-7 w-44 rounded-md bg-surface-2 shimmer-loop" />
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className="reveal"
                  style={revealDelay(Math.min(i, 9) * 45)}
                >
                  <div className="aspect-[3/4] w-full rounded-[0.5rem] bg-surface-2 shimmer-loop ring-1 ring-line/80" />
                </div>
              ))}
            </div>
          </section>
          <PanelSkeleton rows={10} posterClass="h-20 w-14" rank />
        </div>

        <section className="relative mt-0">
          <div className="mb-5 flex items-end gap-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-1 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-24 rounded" />
                <Skeleton className="h-6 w-40 rounded-md" />
              </div>
            </div>
          </div>
          <RankedGridSkeleton />
        </section>
      </div>
    </div>
  );
}
