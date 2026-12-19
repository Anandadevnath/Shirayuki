"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import {
  Play,
  Plus,
  Check,
  Star,
  Film,
  Flame,
  Diamond,
} from "lucide-react";
import type { SpotlightModel } from "@/lib/providers/types";
import { EpBadges } from "@/components/anime/Badges";
import { TapButton, TapLink, pressProps } from "@/components/motion/tappable";
import { truncate } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";
import { isInList, toggleList, WATCHLIST_EVENT } from "@/lib/watchlist/local";

function totalEpisodes(a: SpotlightModel): number | null {
  return a.episodes.sub ?? a.episodes.dub ?? null;
}

function MyListButton({ anime }: { anime: SpotlightModel }) {
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const sync = () => setAdded(isInList(anime.id));
    sync();
    window.addEventListener(WATCHLIST_EVENT, sync);
    return () => window.removeEventListener(WATCHLIST_EVENT, sync);
  }, [anime.id]);

  return (
    <TapButton
      type="button"
      onClick={() =>
        toggleList({ id: anime.id, title: anime.title, poster: anime.poster, type: anime.type })
      }
      aria-pressed={added}
      aria-label={`${added ? "Remove from" : "Add to"} My List: ${anime.title}`}
      {...pressProps}
      className={cn(
        "text-btn flex h-11 items-center gap-2 rounded-[var(--radius-btn)] border px-5 backdrop-blur-md transition-colors",
        added
          ? "border-frost/50 bg-frost-soft text-frost"
          : "border-line bg-base/30 text-snow hover:border-frost/40 hover:text-frost",
      )}
    >
      {added ? <Check className="size-4" /> : <Plus className="size-4" />}
      {added ? "In My List" : "My List"}
    </TapButton>
  );
}

const MAX_SLIDES = 7;

export function Spotlight({ items }: { items: SpotlightModel[] }) {
  const list = (items ?? []).slice(0, MAX_SLIDES);
  const n = list.length;
  const [active, setActive] = useState(0);
  const [interacting, setInteracting] = useState(false);

  const [artReady, setArtReady] = useState(false);
  const artRef = useRef<HTMLImageElement>(null);
  const markArtReady = useCallback(() => setArtReady(true), []);

  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => {
    setSeen((prev) => {
      const nextIdx = (active + 1) % n;
      if (prev.has(active) && prev.has(nextIdx)) return prev;
      const next = new Set(prev);
      next.add(active);
      next.add(nextIdx);
      return next;
    });
  }, [active, n]);

  useLayoutEffect(() => {
    if (artReady) return;
    const img = artRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) markArtReady();
    else if (img.complete) markArtReady();
  }, [artReady, active, seen, markArtReady]);

  useLayoutEffect(() => {
    if (artReady) return;
    if (!list[active]?.poster) markArtReady();
  }, [artReady, active, list, markArtReady]);

  useEffect(() => {
    if (artReady) return;
    const t = setTimeout(markArtReady, 2500);
    return () => clearTimeout(t);
  }, [artReady, markArtReady]);

  const go = useCallback((idx: number) => setActive(((idx % n) + n) % n), [n]);
  const step = useCallback(
    (dir: 1 | -1) => setActive((p) => (p + dir + n) % n),
    [n],
  );
  const drag = useRef<{ x: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (!n || interacting) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((p) => (p + 1) % n), 7000);
    return () => clearInterval(t);
  }, [n, interacting]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    drag.current = { x: e.clientX, moved: false };
    setInteracting(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 60) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      step(dx < 0 ? 1 : -1);
    }
  };
  const endDrag = (e: React.PointerEvent) => {
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    drag.current = null;
    setInteracting(false);
  };

  if (!n) return null;
  const a = list[active];
  const eps = totalEpisodes(a);

  const heroDelay = (ms: number) =>
    ({ "--hero-delay": `${ms}ms` }) as React.CSSProperties;

  return (
    <section
      className="relative left-[calc(50%-50cqw)] -mt-[calc(4rem_+_var(--space-page-y))] w-[100cqw] overflow-x-clip focus:outline-none focus-visible:ring-1 focus-visible:ring-frost/60 touch-pan-y select-none"
      role="group"
      aria-roledescription="carousel"
      aria-label="Featured anime"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => {
        if (drag.current) return;
        setInteracting(false);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onFocus={() => setInteracting(true)}
      onBlur={() => setInteracting(false)}
    >
      <div className="relative flex h-[94svh] min-h-[min(680px,94svh)] max-h-[1120px] w-full flex-col">
        <motion.div
          aria-hidden
          className="art-dissolve pointer-events-none absolute inset-x-0 top-0 h-[calc(100%+12rem)]"
        >
          <div className="absolute inset-0">
            {list.map((s, idx) =>
              s.poster ? (
                <div
                  key={s.id}
                  className={cn(
                    "hero-slide-fade absolute inset-0",
                    idx === active ? "opacity-100" : "opacity-0",
                  )}
                >
                  {seen.has(idx) && (
                    <Image
                      src={s.poster}
                      alt=""
                      aria-hidden
                      fill
                      sizes="100vw"
                      quality={50}
                      className={cn(
                        "scale-110 object-cover opacity-60 blur-2xl",
                        idx === active && "hero-backdrop-art",
                      )}
                    />
                  )}
                  {seen.has(idx) ? (
                    <Image
                      src={s.poster}
                      alt=""
                      fill
                      sizes="100vw"
                      ref={idx === active ? artRef : undefined}
                      onLoad={idx === active ? markArtReady : undefined}
                      onError={idx === active ? markArtReady : undefined}
                      className={cn(
                        "object-cover object-[center_22%]",
                        idx === active && "hero-art",
                      )}
                      priority={idx === 0}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-surface-2 shimmer-loop" />
                  )}
                </div>
              ) : null,
            )}
          </div>

          <div aria-hidden className="absolute inset-0 overflow-hidden">
            <div className="aurora-a absolute -left-[12%] top-[12%] h-[62%] w-[55%] rounded-full bg-frost/[0.08] blur-[130px]" />
            <div className="aurora-b absolute -right-[10%] top-[38%] h-[58%] w-[46%] rounded-full bg-frost-deep/[0.08] blur-[140px]" />
          </div>
        </motion.div>

        <div aria-hidden className="scrim-dissolve pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,color-mix(in_oklch,var(--color-base)_95%,transparent),color-mix(in_oklch,var(--color-base)_55%,transparent)_45%,color-mix(in_oklch,var(--color-base)_30%,transparent)_70%,color-mix(in_oklch,var(--color-base)_18%,transparent))]" />
          <div className="absolute inset-0 hidden bg-[linear-gradient(to_right,transparent_60%,color-mix(in_oklch,var(--color-base)_12%,transparent))] lg:block" />
          <div className="absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-base/35 via-base/10 to-transparent" />
        </div>
        <div className="absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-base/80 via-base/40 via-38% to-transparent" />

        {!artReady && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 bg-surface-2 shimmer-loop"
          />
        )}

        {n > 1 && artReady && (
          <div className="absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center gap-3 sm:right-7 sm:flex">
            {list.map((_, idx) => (
              <button
                key={idx}
                onClick={() => go(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={idx === active}
                className="group grid place-items-center p-1 transition-transform hover:scale-125"
              >
                <Diamond
                  className={cn(
                    "transition-[color,fill]",
                    idx === active
                      ? "size-3.5 fill-frost text-frost drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
                      : "size-2.5 fill-snow/25 text-snow/25 group-hover:fill-snow/60 group-hover:text-snow/60",
                  )}
                />
              </button>
            ))}
          </div>
        )}

        <motion.div
          className="relative z-10 flex flex-1 items-center pb-[10vh]"
        >
          <div className="relative mx-auto w-full max-w-[1460px] px-4 sm:px-6 lg:px-8">
            <div
              className="hero-in pointer-events-none absolute left-0 top-1/2 z-10 hidden -translate-y-1/2 flex-col items-center gap-4 lg:flex"
              style={heroDelay(520)}
            >
              <span className="h-14 w-px bg-gradient-to-b from-transparent to-frost/50" />
              <span
                className="font-accent text-[11px] font-medium tabular-nums text-snow/65"
                style={{ writingMode: "vertical-rl" }}
              >
                {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
              </span>
              <span className="h-14 w-px bg-gradient-to-b from-frost/50 to-transparent" />
            </div>
            <div className="flex max-w-xl flex-col gap-5">
              <div key={active} className="contents">
                <h2
                  className="hero-in text-hero line-clamp-2 [text-shadow:0_2px_20px_rgba(0,0,0,0.75)]"
                  style={heroDelay(60)}
                >
                  {a.title}
                </h2>

                <div
                  className="hero-in flex flex-wrap items-center gap-2 text-meta text-muted"
                  style={heroDelay(150)}
                >
                  {a.type && (
                    <span className="rounded-[var(--radius-btn)] border border-line bg-base/40 px-2.5 py-1 backdrop-blur-sm">
                      {a.type}
                    </span>
                  )}
                  {a.quality && (
                    <span className="rounded-[var(--radius-btn)] bg-frost-soft px-2.5 py-1 font-semibold text-frost">
                      {a.quality}
                    </span>
                  )}
                  <EpBadges sub={a.episodes.sub} dub={a.episodes.dub} />
                </div>

                <div className="hero-in flex flex-col gap-3" style={heroDelay(240)}>
                  {a.description && (
                    <p className="text-desc max-w-lg text-muted/90 [@media(max-height:480px)]:hidden sm:line-clamp-2">
                      {truncate(a.description, 170)}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-meta font-medium text-snow [@media(max-height:480px)]:hidden">
                    {!!a.score && (
                      <span className="flex items-center gap-1.5">
                        <Star className="size-4 fill-warning text-warning" /> {a.score}
                        <span className="text-faint">Rating</span>
                      </span>
                    )}
                    {eps != null && (
                      <span className="flex items-center gap-1.5">
                        <Film className="size-4 text-frost" /> {eps}
                        <span className="text-faint">Episodes</span>
                      </span>
                    )}
                    {typeof a.rank === "number" && (
                      <span className="flex items-center gap-1.5">
                        <Flame className="size-4 text-sakura" />
                        <span className="text-faint">Trending</span> #{a.rank}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="hero-in mt-3 flex flex-wrap items-center gap-3" style={heroDelay(430)}>
                <TapLink
                  href={`/watch/${a.id}`}
                  {...pressProps}
                  className="text-btn flex h-11 items-center gap-2 rounded-[var(--radius-btn)] bg-frost px-5 on-frost"
                >
                  <Play className="size-4 fill-current" /> Watch Now
                </TapLink>
                <MyListButton anime={a} />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
