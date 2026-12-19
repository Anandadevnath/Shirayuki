import { cn } from "@/lib/utils/cn";
import { revealDelay } from "@/lib/utils/reveal";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-md bg-surface-2 shimmer-loop", className)} />;
}

function Stagger({
  count,
  children,
  className,
}: {
  count: number;
  children: (i: number) => React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="reveal-fade"
          style={revealDelay(i * 60)}
        >
          {children(i)}
        </div>
      ))}
    </div>
  );
}

function CardSkeleton({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={className} style={style}>
      <Skeleton className="aspect-[3/4] w-full rounded-[0.5rem] ring-1 ring-line/80" />
    </div>
  );
}

export function ToolbarSkeleton() {
  return (
    <section>
      <div className="mb-3 flex items-center justify-end gap-3">
        <Skeleton className="h-3 w-20 rounded" />
        <Skeleton className="size-11 rounded-[var(--radius-btn)]" />
        <Skeleton className="size-11 rounded-[var(--radius-btn)]" />
      </div>
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:flex-nowrap">
        <Skeleton className="h-11 min-w-0 flex-1 basis-40 rounded-[var(--radius-btn)]" />
        <Skeleton className="h-11 min-w-0 flex-1 basis-36 rounded-[var(--radius-btn)]" />
        <Skeleton className="h-11 min-w-0 flex-1 basis-36 rounded-[var(--radius-btn)]" />
        <Skeleton className="h-11 min-w-0 flex-1 basis-36 rounded-[var(--radius-btn)]" />
        <Skeleton className="h-11 min-w-0 flex-1 basis-36 rounded-[var(--radius-btn)]" />
        <Skeleton className="size-11 shrink-0 rounded-[var(--radius-btn)]" />
        <Skeleton className="h-11 w-[6.5rem] shrink-0 rounded-[var(--radius-btn)]" />
      </div>
      <Skeleton className="mt-2.5 h-3 w-36 rounded" />
    </section>
  );
}

export function GridSkeleton({ count = 18 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

export function SpotlightSkeleton() {
  return (
    <section className="relative left-[calc(50%-50cqw)] -mt-[calc(4rem_+_var(--space-page-y))] w-[100cqw] overflow-hidden">
      <div className="relative flex h-[94svh] min-h-[min(680px,94svh)] max-h-[1120px] w-full flex-col">
        <div className="absolute inset-0 bg-surface-2 shimmer-loop" />
        <div className="absolute inset-0 bg-gradient-to-r from-base/95 via-base/55 via-45% to-base/45 lg:to-base/15" />
        <div className="absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-base/45 via-base/12 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-base/80 via-base/45 via-38% to-transparent" />
        <div className="relative z-10 flex flex-1 items-center pb-[8vh]">
          <div className="mx-auto w-full max-w-[1460px] px-4 sm:px-6 lg:px-8">
            <div className="flex max-w-xl flex-col gap-5 reveal">
              <Skeleton className="h-10 w-3/4 rounded-lg sm:h-14" />
              <Skeleton className="h-10 w-2/3 rounded-lg sm:h-14" />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-14 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-full max-w-lg rounded" />
              <Skeleton className="h-4 w-5/6 max-w-lg rounded" />
              <div className="mt-2 flex gap-3">
                <Skeleton className="h-12 w-36 rounded-2xl" />
                <Skeleton className="h-12 w-32 rounded-2xl" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TrendingSkeleton({
  cards = 6,
  offsetClassName = "-mt-48",
}: {
  cards?: number;
  offsetClassName?: string;
}) {
  return (
    <section className={cn("relative", offsetClassName)}>
      <div className="mb-5 flex items-end gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-1 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-24 rounded" />
            <Skeleton className="h-6 w-32 rounded-md" />
          </div>
        </div>
        <div className="ml-auto hidden shrink-0 gap-2 sm:flex">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="size-9 rounded-full" />
        </div>
      </div>
      <div className="flex gap-3.5 overflow-hidden px-0.5 py-1">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="reveal relative w-44 shrink-0 sm:w-52 md:w-56"
            style={revealDelay(i * 70)}
          >
            <Skeleton className="aspect-[3/2] w-full rounded-2xl" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function RankedGridSkeleton({
  cards = 12,
  className,
}: {
  cards?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7",
        className,
      )}
    >
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="reveal relative"
          style={revealDelay(Math.min(i, 11) * 45)}
        >
          <Skeleton className="aspect-[3/4] w-full rounded-[0.5rem] ring-1 ring-line/80" />
        </div>
      ))}
    </div>
  );
}

export function LatestEpisodesSkeleton() {
  return (
    <section className="relative">
      <div className="mb-4 flex flex-col items-center gap-2.5">
        <Skeleton className="h-3 w-20 rounded" />
        <Skeleton className="h-8 w-56 rounded-md" />
      </div>
      <div className="relative grid h-[43vw] max-h-[296px] min-h-[224px] w-full place-items-center">
        {[-2, -1, 0, 1, 2].map((off) => {
          const abs = Math.abs(off);
          return (
            <div
              key={off}
              className="reveal absolute aspect-[3/4] h-full"
              style={{
                transform: `translateX(${off * 78}%) scale(${1 - abs * 0.12}) rotateY(${-Math.sign(off) * Math.min(abs, 2) * 28}deg)`,
                opacity: 1 - abs * 0.22,
                zIndex: 10 - abs,
                ...revealDelay(abs * 80),
              }}
            >
              <Skeleton
                className={cn(
                  "h-full w-full rounded-[1.5rem]",
                  off === 0 && "ring-1 ring-frost/40",
                )}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ListRowSkeleton({
  posterClass,
  rank = false,
}: {
  posterClass: string;
  rank?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      {rank && <Skeleton className="h-7 w-6 shrink-0 rounded-sm" />}
      <Skeleton className={cn("shrink-0 rounded-sm", posterClass)} />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-4/5 rounded" />
        <Skeleton className="h-3 w-1/2 rounded" />
      </div>
    </div>
  );
}

export function PanelSkeleton({
  rows = 5,
  posterClass = "h-16 w-12",
  rank = false,
  footer = false,
  className,
}: {
  rows?: number;
  posterClass?: string;
  rank?: boolean;
  footer?: boolean;
  className?: string;
}) {
  return (
    <section className={cn("glass flex flex-col rounded-lg p-4 sm:p-5", className)}>
      <Skeleton className="mb-1 h-6 w-36 rounded-md" />
      <Stagger count={rows} className="flex flex-1 flex-col divide-y divide-line/40">
        {() => <ListRowSkeleton posterClass={posterClass} rank={rank} />}
      </Stagger>
      {footer && <Skeleton className="mt-3 h-5 w-24 rounded" />}
    </section>
  );
}

export function ScheduleSkeleton() {
  return (
    <section className="relative">
      <div className="relative overflow-hidden rounded-2xl glass p-5 sm:p-7">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-1 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-28 rounded" />
              <Skeleton className="h-6 w-48 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-9 w-44 rounded-full" />
        </div>
        <div className="mb-6 flex gap-2.5 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-[4.25rem] min-w-[6.5rem] shrink-0 rounded-md" />
          ))}
        </div>
        <Stagger count={6} className="divide-y divide-line/40">
          {() => (
            <div className="flex items-center gap-4 py-4">
              <Skeleton className="h-3.5 w-12 rounded" />
              <Skeleton className="h-3.5 flex-1 rounded" />
              <Skeleton className="h-3.5 w-20 rounded" />
            </div>
          )}
        </Stagger>
      </div>
    </section>
  );
}

export function WatchSkeleton() {
  return (
    <div className="space-y-8">
      <div className="grid items-stretch gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="laser-frame laser-live glass watch-glass relative overflow-hidden rounded-md">
            <Skeleton className="aspect-video w-full rounded-md" />
          </div>

          <div className="laser-frame laser-live glass watch-glass relative flex min-w-0 flex-col overflow-hidden rounded-md">
            <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3.5 sm:px-6">
              <Skeleton className="h-8 w-24 rounded-[var(--radius-btn)]" />
              <Skeleton className="h-8 w-24 rounded-[var(--radius-btn)]" />
              <Skeleton className="ml-auto h-8 w-8 rounded-[var(--radius-btn)]" />
              <Skeleton className="h-8 w-8 rounded-[var(--radius-btn)]" />
            </div>

            <div className="border-b border-white/10 bg-white/[0.03] px-5 py-4 sm:px-6">
              <Skeleton className="h-6 w-2/3 rounded-md" />
              <Skeleton className="mt-2 h-3.5 w-1/3 rounded" />
            </div>

            <div className="space-y-3 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-3">
                <Skeleton className="h-3.5 w-28 rounded" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-7 w-16 rounded-sm" />
                  <Skeleton className="h-7 w-16 rounded-sm" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Skeleton className="h-3.5 w-16 rounded" />
                <div className="flex flex-wrap gap-1.5">
                  <Skeleton className="h-7 w-20 rounded-sm" />
                  <Skeleton className="h-7 w-16 rounded-sm" />
                  <Skeleton className="h-7 w-20 rounded-sm" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="laser-frame laser-live glass watch-glass flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md">
          <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <Skeleton className="h-5 w-20 flex-1 rounded" />
            <Skeleton className="h-8 w-20 rounded-[var(--radius-btn)]" />
            <Skeleton className="size-7 rounded-[var(--radius-btn)]" />
            <Skeleton className="size-7 rounded-[var(--radius-btn)]" />
            <Skeleton className="size-7 rounded-[var(--radius-btn)]" />
          </div>
          <div className="px-2.5 pt-2.5">
            <Skeleton className="h-8 w-full rounded-[var(--radius-btn)]" />
          </div>
          <div className="max-h-[640px] flex-1 space-y-0.5 overflow-hidden p-2.5">
            {Array.from({ length: 14 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-[var(--radius-btn)] px-3 py-2"
              >
                <Skeleton className="h-3.5 w-7 shrink-0 rounded" />
                <div
                  className="h-3.5 rounded bg-surface-2 shimmer-loop"
                  style={{ width: `${70 - (i % 4) * 10}%` }}
                />
              </div>
            ))}
          </div>
        </aside>
      </div>

      <div className="section-stack mt-8">
        <section>
          <div className="mb-4 flex flex-col gap-1.5">
            <Skeleton className="h-2.5 w-16 rounded" />
            <Skeleton className="h-6 w-36 rounded-md" />
          </div>
          <div className="flex gap-4 overflow-hidden pt-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/2] w-44 shrink-0 rounded-[0.5rem] bg-surface-2 shimmer-loop ring-1 ring-line sm:w-52 md:w-56"
              />
            ))}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-md glass p-5 sm:p-8">
          <div className="grid gap-6 md:grid-cols-[180px_1fr]">
            <Skeleton className="aspect-[3/4] w-full rounded-md" />

            <div className="min-w-0 space-y-5">
              <div className="space-y-3">
                <Skeleton className="h-7 w-3/4 rounded-md sm:h-9" />
                <Skeleton className="h-7 w-1/2 rounded-md sm:h-9" />
              </div>

              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-14 rounded-full" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>

              <div className="space-y-2">
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-5/6 rounded" />
                <Skeleton className="h-3.5 w-2/3 rounded" />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-14 rounded-full" />
                <Skeleton className="h-6 w-[4.5rem] rounded-full" />
                <Skeleton className="h-6 w-12 rounded-full" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
