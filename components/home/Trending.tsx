"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Play, ChevronLeft, ChevronRight } from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { SmartImage } from "@/components/ui/SmartImage";
import { RankedGrid } from "@/components/anime/RankedGrid";
import { RAIL_FADE_BOTH } from "@/components/common/RailShell";
import { SectionTitle } from "@/components/common/SectionHeader";
import { cn } from "@/lib/utils/cn";

function TrendCard({
  s,
  rank,
  ariaHidden = false,
  baseline,
}: {
  s: AnimeCardModel;
  rank: number;
  ariaHidden?: boolean;
  baseline: string;
}) {
  const top3 = rank <= 3;
  return (
    <Link
      href={`/anime/${s.id}`}
      aria-label={`${baseline} #${rank}: ${s.title}`}
      aria-hidden={ariaHidden}
      tabIndex={ariaHidden ? -1 : undefined}
      className="group relative aspect-[3/2] w-44 shrink-0 transform-gpu hover:-translate-y-1 sm:w-52 md:w-56"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 shadow-[var(--shadow-frost)] group-hover:opacity-100"
      />

      <div
        className={cn(
          "relative h-full w-full overflow-hidden rounded-2xl ring-1",
          top3 ? "ring-frost/35" : "ring-line",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-10 rounded-2xl ring-1 opacity-0 group-hover:opacity-100",
            top3 ? "ring-frost/60" : "ring-frost/50",
          )}
        />

        {s.poster && (
          <SmartImage
            src={s.poster}
            alt=""
            fill
            sizes="224px"
            className="object-cover brightness-[0.97]"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-base/90 via-base/20 to-transparent" />

        <div className="absolute inset-0 bg-frost-soft opacity-0 group-hover:opacity-100" />

        <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100">
          <span className="grid size-11 scale-75 place-items-center rounded-full bg-base/70 text-frost ring-1 ring-frost/50 backdrop-blur-sm group-hover:scale-100">
            <Play className="size-5 fill-current" />
          </span>
        </span>

        <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 p-2.5">
          <span
            className={cn(
              "font-display text-4xl font-bold leading-[0.82] tracking-tight [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] sm:text-5xl",
              top3 ? "text-frost" : "text-snow",
            )}
            style={{
              WebkitTextStroke: top3
                ? "1.5px var(--color-frost)"
                : "1px rgba(255,255,255,0.55)",
            }}
          >
            {rank}
          </span>
          <span className="text-caption line-clamp-2 pb-0.5 text-left font-semibold leading-tight text-snow [text-shadow:0_1px_6px_rgba(0,0,0,0.9)] group-hover:text-frost">
            {s.title}
          </span>
        </div>
      </div>
    </Link>
  );
}

type MarqueeSectionProps = {
  items: AnimeCardModel[];
  title: string;
  icon: ReactNode;
  ariaLabelPrefix?: string;
  id?: string;
  offsetClassName?: string;
  layout?: "marquee" | "grid";
  gridVisibleRows?: number;
  showArrows?: boolean;
};

export function Trending({
  items,
  title = "Trending",
  icon,
  ariaLabelPrefix = "Trending",
  id = "trending-heading",
  offsetClassName = "-mt-48",
  layout = "marquee",
  gridVisibleRows,
  showArrows = true,
}: MarqueeSectionProps) {
  const [gridExpanded, setGridExpanded] = useState(false);
  const [gridVisibleCount, setGridVisibleCount] = useState<number | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const holdUntilRef = useRef(0);

  useEffect(() => {
    const el = railRef.current;
    const track = trackRef.current;
    if (!el || !track || layout !== "marquee") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pos = el.scrollLeft;
    let dir = 1;
    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      const dt = Math.min(now - last, 64);
      last = now;
      const max = el.scrollWidth - el.clientWidth;
      if (Math.abs(el.scrollLeft - Math.floor(pos)) > 2) pos = el.scrollLeft;
      if (!pausedRef.current && now > holdUntilRef.current && max > 0) {
        pos += dir * dt * 0.03;
        if (pos >= max) {
          pos = max;
          dir = -1;
        } else if (pos <= 0) {
          pos = 0;
          dir = 1;
        }
        const whole = Math.floor(pos);
        el.scrollLeft = whole;
        track.style.transform = `translate3d(${whole - pos}px,0,0)`;
      }
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [layout]);

  const onArrow = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    holdUntilRef.current = performance.now() + 2500;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!items?.length) return null;

  const rankOf = (s: AnimeCardModel, i: number) =>
    typeof s.rank === "number" ? s.rank : i + 1;

  return (
    <section className={cn("relative", offsetClassName)}>
      <div className="mb-5 flex items-end gap-4">
        <SectionTitle id={id} icon={icon}>
          {title}
        </SectionTitle>

        {showArrows && layout === "marquee" && (
          <div className="ml-auto flex shrink-0 gap-2">
            <button
              onClick={() => onArrow(-1)}
              aria-label={`Scroll ${title} left`}
              className="grid size-9 place-items-center rounded-full glass text-muted hover:border-frost/40 hover:text-snow active:scale-90"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              onClick={() => onArrow(1)}
              aria-label={`Scroll ${title} right`}
              className="grid size-9 place-items-center rounded-full bg-frost on-frost transition-transform duration-200 hover:scale-105 active:scale-90"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>

      {layout === "grid" ? (
        <>
          <RankedGrid
            items={items}
            visibleRows={gridVisibleRows}
            expanded={gridExpanded}
            onVisibleCountChange={setGridVisibleCount}
          />
          {!gridExpanded &&
            gridVisibleCount != null &&
            gridVisibleCount < items.length && (
              <div className="mt-7 flex justify-center">
                <button
                  type="button"
                  onClick={() => setGridExpanded(true)}
                  aria-expanded={false}
                  className="press text-btn flex h-10 items-center gap-2 rounded-[var(--radius-btn)] border border-line/60 bg-surface/50 px-5 text-muted transition-colors hover:border-frost/40 hover:text-frost"
                >
                  View more
                </button>
              </div>
            )}
          {gridExpanded && (
            <div className="mt-7 flex justify-center">
              <button
                type="button"
                onClick={() => setGridExpanded(false)}
                aria-expanded={gridExpanded}
                className="press text-btn flex h-10 items-center gap-2 rounded-[var(--radius-btn)] border border-line/60 bg-surface/50 px-5 text-muted transition-colors hover:border-frost/40 hover:text-frost"
              >
                Show less
              </button>
            </div>
          )}
        </>
      ) : (
        <div
          ref={railRef}
          onPointerEnter={() => (pausedRef.current = true)}
          onPointerLeave={() => (pausedRef.current = false)}
          onFocus={() => (pausedRef.current = true)}
          onBlur={() => (pausedRef.current = false)}
          className="no-scrollbar flex transform-gpu overflow-x-auto px-0.5 pb-1 pt-3"
          style={{ maskImage: RAIL_FADE_BOTH, WebkitMaskImage: RAIL_FADE_BOTH }}
        >
          <div ref={trackRef} className="flex gap-3.5 will-change-transform">
            {items.map((s, idx) => (
              <TrendCard key={`${s.id}-${idx}`} s={s} rank={rankOf(s, idx)} baseline={ariaLabelPrefix} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
