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

const TODAY = () =>
  new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function dayDate(name: string): string {
  const now = new Date();
  const ahead = (WEEKDAYS.indexOf(name) - now.getUTCDay() + 7) % 7;
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + ahead),
  ).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
}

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
        className="group flex items-center gap-3 rounded-[var(--radius-sm)] p-2 hover:bg-surface-2"
      >
        <span className="relative block h-16 w-12 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-surface-2">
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

function ScheduleItemCard({ it, clone = false }: { it: ScheduleItem; clone?: boolean }) {
  return (
    <Link
      aria-hidden={clone || undefined}
      tabIndex={clone ? -1 : undefined}
      href={`/anime/${it.id}`}
      title={it.title}
      className="group block w-[40vw] shrink-0 snap-start rounded-[var(--radius-sm)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost sm:w-[23vw] md:w-[190px]"
    >
      <div className="relative aspect-[2/3] transform-gpu overflow-hidden rounded-[var(--radius-sm)] bg-surface-2 transition-transform duration-200 ease-out group-hover:-translate-y-1.5 motion-reduce:transform-none">
        {it.poster ? (
          <SmartImage
            src={it.poster}
            alt=""
            fill
            sizes="(max-width:640px) 40vw, 190px"
            className="object-cover group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center text-faint">No image</div>
        )}
        {it.airTime && (
          <span className="absolute left-2 top-2 rounded-md bg-base/85 px-2 py-0.5 font-accent text-xs font-semibold text-frost">
            {it.airTime}
          </span>
        )}
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-base via-base/85 to-transparent p-3 pt-16">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-snow group-hover:text-frost">
            {it.title}
          </h3>
          <span className="flex items-center justify-between gap-2">
            <TypePill type={it.type} />
            {it.episodeNumber && <span className="text-xs font-medium text-muted">{it.episodeNumber}</span>}
          </span>
        </div>
        <span aria-hidden className="absolute inset-0 rounded-[var(--radius-sm)] ring-1 ring-inset ring-white/10" />
      </div>
    </Link>
  );
}

export function ScheduleCalendar({
  days,
  className,
}: {
  days: ScheduleWeekday[];
  className?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(() => {
    const today = days.findIndex((d) => d.day === TODAY() && d.items.length > 0);
    if (today !== -1) return today;
    const first = days.findIndex((d) => d.items.length > 0);
    return first === -1 ? 0 : first;
  });

  const reduce = useReducedMotionSSR();

  const select = (i: number) => {
    setActive(i);
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ left: 0 });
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
  const day = {
    ...days[active],
    items: [...days[active].items].sort((a, b) => (a.airTime ?? "99:99").localeCompare(b.airTime ?? "99:99")),
  };
  const isEmpty = day.items.length === 0;
  const count = day.items.length;
  const loop = !reduce && count >= 8;

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!loop || !scroller) return;
    let pos = scroller.scrollLeft;
    let written = pos;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const dt = Math.min(now - last, 100);
      last = now;
      const cards = scroller.children as HTMLCollectionOf<HTMLElement>;
      const period = cards[count].offsetLeft - cards[0].offsetLeft;
      if (pausedRef.current || Math.abs(scroller.scrollLeft - written) > 2) {
        pos = scroller.scrollLeft;
      } else {
        pos -= dt * 0.04;
        if (pos <= 0) pos += period;
        scroller.scrollLeft = pos;
      }
      written = scroller.scrollLeft;
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [loop, count, active]);

  return (
    <div
      className={cn(className)}
      onPointerEnter={() => { pausedRef.current = true; }}
      onPointerLeave={() => { pausedRef.current = false; }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) pausedRef.current = true; }}
      onBlur={() => { pausedRef.current = false; }}
      onTouchStart={() => { pausedRef.current = true; }}
      onTouchEnd={() => { pausedRef.current = false; }}
    >
      <nav
        role="tablist"
        aria-label="Select weekday"
        className="no-scrollbar mb-5 flex gap-1 overflow-x-auto"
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
                "relative flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 whitespace-nowrap rounded-[var(--radius-sm)] px-3 py-2.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-frost/60",
                isActive ? "bg-frost-soft text-frost" : "text-muted hover:bg-surface-2 hover:text-snow",
              )}
            >
              <span className="text-[13px] font-semibold leading-tight">{d.day.slice(0, 3)}</span>
              <span className="font-accent text-[11px] leading-tight opacity-70">{dayDate(d.day)}</span>
              {d.day === TODAY() && (
                <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-frost" aria-label="Today" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-snow">
          {day.day}
          <span className="ml-2 font-accent text-xs font-normal text-faint">
            {day.items.length} {day.items.length === 1 ? "release" : "releases"}
          </span>
        </h3>
        <div className="hidden shrink-0 gap-1 sm:flex">
          <button
            type="button"
            onClick={() => nudge(-1)}
            aria-label="Scroll left"
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] border border-line/70 text-muted hover:border-frost/40 hover:text-snow"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => nudge(1)}
            aria-label="Scroll right"
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] border border-line/70 text-muted hover:border-frost/40 hover:text-snow"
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
        className={cn(
          "no-scrollbar -mx-1 flex gap-4 overflow-x-auto scroll-pl-1 px-1 pb-4 pt-1 outline-none",
          !loop && "snap-x-rail",
        )}
      >
        {isEmpty ? (
          <p className="flex w-full items-center justify-center rounded-[var(--radius-sm)] border border-line/70 bg-surface/40 px-4 py-10 text-center font-accent text-[11px] text-faint">
            No premieres scheduled for {day.day}
          </p>
        ) : (
          day.items.map((it) => <ScheduleItemCard key={it.id} it={it} />)
        )}
        {loop && day.items.map((it) => <ScheduleItemCard key={`clone-${it.id}`} it={it} clone />
        )}
      </div>

    </div>
  );
}
