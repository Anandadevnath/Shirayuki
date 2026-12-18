"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Play, ChevronLeft, ChevronRight } from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { SmartImage } from "@/components/ui/SmartImage";
import { RankedGrid } from "@/components/anime/RankedGrid";
import { cn } from "@/lib/utils/cn";

/** One ranked landscape card. Pulled out so the rail and any future layout
 *  fallback rail can share the exact same markup. */
function TrendCard({
  s,
  rank,
  ariaHidden = false,
  baseline,
}: {
  s: AnimeCardModel;
  rank: number;
  ariaHidden?: boolean;
  /** label prefix for the a11y rank announcement, e.g. "Trending" */
  baseline: string;
}) {
  const top3 = rank <= 3;
  return (
    <Link
      href={`/anime/${s.id}`}
      // A11 fix: include the rank in the aria-label so screen readers
      // announce "Trending #1: Naruto" instead of just the title.
      aria-label={`${baseline} #${rank}: ${s.title}`}
      aria-hidden={ariaHidden}
      tabIndex={ariaHidden ? -1 : undefined}
      className="group relative aspect-[3/2] w-44 shrink-0 transform-gpu transition-transform duration-300 hover:-translate-y-1 sm:w-52 md:w-56"
    >
      {/* Frost lift shadow — opacity-crossfaded sibling on the unclipped outer
          wrapper, never a transitioned box-shadow (which would repaint the
          card body every hover frame). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 shadow-[var(--shadow-frost)] transition-opacity duration-300 group-hover:opacity-100"
      />

      {/* Clipped frame — the ring crossfades frost on hover via a sibling
          overlay (ring on the frame stays static, no box-shadow repaint). */}
      <div
        className={cn(
          "relative h-full w-full overflow-hidden rounded-2xl ring-1",
          top3 ? "ring-frost/35" : "ring-line",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 z-10 rounded-2xl ring-1 opacity-0 transition-opacity duration-300 group-hover:opacity-100",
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

        {/* Scrim — a light bottom anchor to seat the chart number + title.
            Softer than before so the artwork stays clearly visible; the
            rank/title carry their own text-shadow for legibility. */}
        <div className="absolute inset-0 bg-gradient-to-t from-base/90 via-base/20 to-transparent" />

        {/* Frost wash on hover — tints the art instead of a slow `filter`
            transition on the poster. */}
        <div className="absolute inset-0 bg-frost-soft opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        {/* Hover play affordance */}
        <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="grid size-11 scale-75 place-items-center rounded-full bg-base/70 text-frost ring-1 ring-frost/50 backdrop-blur-sm transition-transform duration-300 group-hover:scale-100">
            <Play className="size-5 fill-current" />
          </span>
        </span>

        {/* Oversized chart rank + title, baseline-aligned */}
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
          <span className="text-caption line-clamp-2 pb-0.5 text-left font-semibold leading-tight text-snow [text-shadow:0_1px_6px_rgba(0,0,0,0.9)] transition-colors group-hover:text-frost">
            {s.title}
          </span>
        </div>
      </div>
    </Link>
  );
}

/**
 * Ranked landscape rail. Cards carry an oversized chart number; the rail is a
 * native horizontal scroller (swipe / trackpad) with arrow buttons. It used to
 * auto-drift as an endless marquee; that was removed as unrequested motion.
 *
 * Generalized so several home sections share one implementation: Trending
 * passes its flame/flame copy, Top Upcoming passes its calendar/upcoming copy.
 * Only the header copy and a11y label differ — the cards and scrolling
 * behaviour are identical by construction.
 */
type MarqueeSectionProps = {
  items: AnimeCardModel[];
  title: string;
  /** lucide glyph rendered before the title */
  icon: ReactNode;
  /** rank-announcement prefix, e.g. "Trending" → "Trending #3: …" */
  ariaLabelPrefix?: string;
  id?: string;
  /** hero-overlap pull-up (Trending only); 0 for mid-page sections */
  offsetClassName?: string;
  /** Presentation. "marquee" (default) is the scrollable ranked rail Trending
   *  uses; "grid" swaps in the multi-row RankedGrid for Top Upcoming. The
   *  header, icon and a11y label semantics are identical either way. */
  layout?: "marquee" | "grid";
  /** "grid" only: collapse the raster to this many WHOLE rows of the live
   *  responsive column count, behind an inline "View more" / "Show less"
   *  toggle. Undefined = render every item (no toggle); the toggle is hidden
   *  when there is nothing to reveal. */
  gridVisibleRows?: number;
  /** Show the manual nudge arrows. Ignored when `layout="grid"` (there is no
   *  rail to nudge, so they are not rendered at all). */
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
  // How many cards the collapsed grid is actually rendering (reported by
  // RankedGrid once the live column count is known), so the overflow toggle is
  // shown only when there is genuinely something hidden.
  const [gridVisibleCount, setGridVisibleCount] = useState<number | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  // Arrow nudge: scroll the rail by ~a viewport-worth.
  const onArrow = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!items?.length) return null;

  const rankOf = (s: AnimeCardModel, i: number) =>
    typeof s.rank === "number" ? s.rank : i + 1;

  return (
    <section className={cn("relative", offsetClassName)}>
      {/* Editorial header — frost accent bar + title, with
          scroll arrows on the right. */}
      <div className="mb-5 flex items-end gap-4">
        <div className="relative flex items-center gap-3">
          {/* Accent bar hangs in the shared container's left gutter
              (-left-4 → occupies the 32px padding zone at lg, 16px at <lg)
              so the heading TEXT starts at the same container edge as the
              hero copy, the rails and every other section — alignment stays
              exact across the homepage. */}
          <span
            aria-hidden
            className="pointer-events-none absolute -left-4 top-1/2 h-10 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-frost to-frost-deep"
          />
          <h2 id={id} className="text-section flex min-w-0 items-center gap-2">
            {icon && <span aria-hidden className="inline-flex text-frost">{icon}</span>}
            {title}
          </h2>
        </div>

        {/* Manual nudge arrows — frost-glass back / frost-filled forward, the
            same pairing the rest of the site uses. They scroll the rail by
            ~a viewport per press. Suppressed
            for the grid presentation (nothing to scroll). */}
        {showArrows && layout === "marquee" && (
          <div className="ml-auto flex shrink-0 gap-2">
            <button
              onClick={() => onArrow(-1)}
              aria-label={`Scroll ${title} left`}
              className="grid size-9 place-items-center rounded-full glass text-muted transition-[color,border-color,transform] duration-200 hover:border-frost/40 hover:text-snow active:scale-90"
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
        // Responsive ranked grid — Top Upcoming. Same 2→6 column tracks as every
        // browse surface; the collapsed view shows `gridVisibleRows` whole rows
        // of the LIVE column count (measured by RankedGrid), so no partial row
        // is ever cut. Expanding reveals the rest in place — no navigation and
        // no refetch: the full `items` array is always in hand and only the
        // rendered slice changes.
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
        // Static, manually scrollable rail (the auto-drifting marquee was
        // removed: motion the user never asked for, and it doubled the DOM).
        // The extra top padding gives the hover-lift and its shadow clearance:
        // `overflow-x-auto` also clips the y-axis, so a tight top pad would cut
        // the lifted card off at the scroll-container edge.
        <div ref={railRef} className="no-scrollbar flex gap-3.5 overflow-x-auto px-0.5 pb-1 pt-3">
          {items.map((s, idx) => (
            <TrendCard key={`${s.id}-${idx}`} s={s} rank={rankOf(s, idx)} baseline={ariaLabelPrefix} />
          ))}
        </div>
      )}
    </section>
  );
}