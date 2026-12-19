"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ScheduleItem, ScheduleWeekday } from "@/lib/providers/types";
import { SmartImage } from "@/components/ui/SmartImage";
import { TypePill } from "@/components/anime/Badges";
import { RAIL_FADE } from "@/components/common/RailShell";
import { cn } from "@/lib/utils/cn";
import { useReducedMotionSSR } from "@/lib/utils/useReducedMotion";

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ScheduleMeta({ it }: { it: ScheduleItem }) {
  return (
    <>
      <TypePill type={it.type} />
      {it.airTime && (
        <span className="rounded bg-base/60 px-1 py-0.5 font-accent text-[11px] font-semibold text-frost">
          {it.airTime}
        </span>
      )}
      {it.episodeNumber && <span className="text-[11px] text-faint">{it.episodeNumber}</span>}
      {it.premiereDate ? (
        <span className="font-accent text-[11px] font-semibold text-frost">
          {formatDate(it.premiereDate)}
        </span>
      ) : (
        <span className="font-accent text-[11px] text-faint">Date TBD</span>
      )}
    </>
  );
}

export function ScheduleItemRow({
  it,
  showComing = false,
}: {
  it: ScheduleItem;
  showComing?: boolean;
}) {
  return (
    <li>
      <Link
        href={`/anime/${it.id}`}
        className="group flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-surface-2"
      >
        <span className="relative block h-16 w-12 shrink-0 overflow-hidden rounded-md bg-surface-2">
          {it.poster && <SmartImage src={it.poster} alt="" fill sizes="48px" className="object-cover" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 line-clamp-2 text-sm font-medium leading-snug text-snow group-hover:text-frost">
            {it.title}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ScheduleMeta it={it} />
          </span>
        </span>
        {showComing && it.isUpcoming && (
          <span className="shrink-0 self-start rounded-[var(--radius-btn)] bg-frost-soft px-2 py-0.5 text-[11px] font-bold text-frost">
            Coming
          </span>
        )}
      </Link>
    </li>
  );
}

function ScheduleItemCard({ it }: { it: ScheduleItem }) {
  return (
    <Link
      href={`/anime/${it.id}`}
      className="group block w-[44vw] shrink-0 snap-start sm:w-[24vw] md:w-[200px]"
    >
      <div className="relative transform-gpu transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 group-active:translate-y-[-0.375rem]">
        <div className="relative aspect-[3/4] overflow-hidden rounded-[0.875rem] bg-surface-2 ring-1 ring-line/80">
          <div className="absolute inset-0 transform-gpu transition-transform duration-300 ease-out group-hover:scale-[1.05] group-focus-visible:scale-[1.05]">
            {it.poster ? (
              <SmartImage
                src={it.poster}
                alt=""
                fill
                sizes="(max-width:640px) 40vw, 200px"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center text-faint">No image</div>
            )}
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[0.875rem] ring-1 ring-frost/50 opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-base/80 to-transparent opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        </div>
      </div>
      <div className="w-full pt-2.5">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-snow transition-colors group-hover:text-frost">
          {it.title}
        </h3>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <ScheduleMeta it={it} />
          {it.isUpcoming && (
            <span className="rounded-[var(--radius-btn)] bg-frost-soft px-2 py-0.5 text-[11px] font-bold text-frost">
              Coming
            </span>
          )}
        </span>
      </div>
    </Link>
  );
}

export function ScheduleCalendar({
  days,
  className,
  autoRotate = false,
}: {
  days: ScheduleWeekday[];
  className?: string;
  autoRotate?: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(() => {
    const first = days.findIndex((d) => d.items.length > 0);
    return first === -1 ? 0 : first;
  });

  const reduce = useReducedMotionSSR();

  const select = (i: number) => {
    setActive(i);
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ left: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const nudge = (dir: 1 | -1) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left: dir * scroller.clientWidth * 0.85,
      behavior: reduce ? "auto" : "smooth",
    });
  };

  const pausedRef = useRef(false);
  useEffect(() => {
    if (!autoRotate || reduce) return;
    const STEP = 3200;
    let timer: number;
    const step = () => {
      const scroller = scrollerRef.current;
      const atEnd = scroller
        ? scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 4
        : true;
      if (!pausedRef.current && atEnd) {
        scroller?.scrollTo({ left: 0 });
        setActive((a) => (a + 1) % days.length);
      } else if (!pausedRef.current) {
        scroller?.scrollBy({ left: scroller.clientWidth * 0.85, behavior: "smooth" });
      }
      timer = window.setTimeout(step, STEP);
    };
    timer = window.setTimeout(step, STEP);
    return () => window.clearTimeout(timer);
  }, [autoRotate, reduce, days.length]);

  const day = days[active];
  const isEmpty = day.items.length === 0;

  return (
    <div
      className={cn(className)}
      onPointerEnter={() => { pausedRef.current = true; }}
      onPointerLeave={() => { pausedRef.current = false; }}
      onFocus={() => { pausedRef.current = true; }}
      onBlur={() => { pausedRef.current = false; }}
      onTouchStart={() => { pausedRef.current = true; }}
      onTouchEnd={() => { pausedRef.current = false; }}
    >
      <div className="mb-3 flex items-center gap-2">
        <nav
          role="tablist"
          aria-label="Select weekday"
          className="no-scrollbar -mx-1 flex flex-1 gap-2 overflow-x-auto px-1 pb-1"
        >
          {days.map((d, i) => {
            const isActive = i === active;
            return (
              <button
                key={d.day}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls="schedule-panel"
                onClick={() => select(i)}
                className={cn(
                  "flex shrink-0 flex-col items-start rounded-[var(--radius-btn)] border px-3 py-1.5 text-left transition-colors",
                  isActive
                    ? "border-frost/50 bg-frost-soft text-frost"
                    : "border-line/60 bg-surface/40 text-muted hover:border-frost/30 hover:text-snow",
                )}
              >
                <span className={cn("text-[13px] font-bold leading-none", isActive ? "text-frost" : "text-snow")}>
                  {d.day}
                </span>
                <span className="mt-1 font-accent text-[11px] leading-none opacity-75">
                  {d.items.length} release{d.items.length === 1 ? "" : "s"}
                </span>
              </button>
            );
          })}
        </nav>
        <div className="hidden shrink-0 gap-1 sm:flex">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Scroll left"
            className="grid size-8 place-items-center rounded-full glass text-muted transition-colors hover:border-frost/40 hover:text-snow"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Scroll right"
            className="grid size-8 place-items-center rounded-full glass text-muted transition-colors hover:border-frost/40 hover:text-snow"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div
        id="schedule-panel"
        role="tabpanel"
        tabIndex={0}
        ref={scrollerRef}
        aria-label={`${day.day} releases, horizontally scrollable`}
        style={{ maskImage: RAIL_FADE, WebkitMaskImage: RAIL_FADE }}
        className="no-scrollbar snap-x-rail -mx-1 flex gap-4 overflow-x-auto scroll-pl-1 px-1 pb-4 pt-1 outline-none"
      >
        {isEmpty ? (
          <p className="flex w-full items-center justify-center rounded-xl border border-line/70 bg-surface/40 px-4 py-10 text-center font-accent text-[11px] text-faint">
            No premieres scheduled for {day.day}
          </p>
        ) : (
          day.items.map((it) => <ScheduleItemCard key={it.id} it={it} />)
        )}
      </div>

    </div>
  );
}
