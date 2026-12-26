"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Clapperboard, Play, Star } from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { CinematicHeader } from "@/components/common/SectionHeader";
import { EpBadges } from "@/components/anime/Badges";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn } from "@/lib/utils/cn";

const AUTOPLAY_MS = 3200;

const STEP_X = 84;
const STEP_Z = 120;
const STEP_RY = 34;
const STEP_SCALE = 0.12;
const VISIBLE = 3;
function wrapOffset(off: number, len: number): number {
  const half = len / 2;
  if (off > half) return off - len;
  if (off < -half) return off + len;
  return off;
}

type Pose = {
  transform: string;
  opacity: number;
  zIndex: number;
  blur: number;
  scrim: number;
};

function pose(offset: number): Pose {
  const abs = Math.abs(offset);
  const dir = Math.sign(offset);
  const x = offset * STEP_X;
  const z = -abs * STEP_Z;
  const ry = -dir * Math.min(abs, 2) * STEP_RY;
  const scale = Math.max(0.6, 1 - abs * STEP_SCALE);
  return {
    transform: `translate3d(calc(-50% + ${x}%), -50%, ${z}px) rotateY(${ry}deg) scale(${scale})`,
    opacity: abs > VISIBLE ? 0 : 1 - abs * 0.16,
    zIndex: 50 - abs,
    blur: abs === 0 ? 0 : Math.min(abs * 0.6, 1.5),
    scrim: Math.min(abs * 0.18 + 0.12, 0.5),
  };
}

const FlowCard = memo(function FlowCard({
  anime,
  p,
  active,
  hidden,
  onSelect,
}: {
  anime: AnimeCardModel;
  p: Pose;
  active: boolean;
  hidden: boolean;
  onSelect: () => void;
}) {
  const epNum = typeof anime.episodeNumber === "number" ? anime.episodeNumber : null;

  return (
    <Link
      href={`/anime/${anime.id}`}
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      onClick={(e) => {
        if (!active) {
          e.preventDefault();
          onSelect();
        }
      }}
      style={{
        transform: p.transform,
        opacity: p.opacity,
        zIndex: p.zIndex,
        ["--blur" as string]: `${p.blur}px`,
      }}
      className={cn(
        "group absolute left-1/2 top-1/2 aspect-[3/4] h-full origin-center transform-gpu",
        "transition-[transform,opacity] duration-500 ease-out",
        "cursor-pointer [backface-visibility:hidden] motion-reduce:transition-none",
        hidden && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "relative h-full w-full overflow-hidden rounded-[var(--radius-md)] bg-surface-2 ring-1",
          !active && "[filter:blur(var(--blur))]",
          active
            ? "ring-frost/60 shadow-[0_24px_48px_-16px_oklch(0_0_0/0.8)]"
            : "ring-line/70 shadow-[var(--shadow-soft)]",
        )}
      >
        {anime.poster ? (
          <div
            className={cn(
              "absolute inset-0 transition-transform duration-700 ease-out",
              active && "group-hover:scale-[1.08]",
            )}
          >
            {hidden ? (
              <div className="absolute inset-0 bg-surface-2" />
            ) : (
              <SmartImage
                src={anime.poster}
                alt={anime.title}
                fill
                sizes="(max-width:640px) 80vw, (max-width:1024px) 60vw, 600px"
                quality={90}
                className="object-cover"
              />
            )}
          </div>
        ) : (
          <div className="grid h-full place-items-center text-faint">No image</div>
        )}

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-base transition-opacity duration-500"
          style={{ opacity: active ? 0 : p.scrim }}
        />

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-base via-base/55 to-transparent"
        />

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
        {active && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 mix-blend-overlay transition-opacity duration-500 group-hover:opacity-100"
            style={{
              background:
                "radial-gradient(45% 45% at 50% 30%, rgba(255,255,255,0.5), transparent 60%)",
            }}
          />
        )}

        <div className="absolute left-3 top-3">
          <EpBadges sub={anime.episodes.sub} dub={anime.episodes.dub} />
        </div>
        {epNum != null && (
          <span className="absolute right-3 top-3 rounded-md bg-frost-soft px-2 py-0.5 text-[11px] font-bold text-frost backdrop-blur-sm">
            EP {epNum}
          </span>
        )}

        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
          <h3
            className={cn(
              "text-title line-clamp-2 text-snow [text-shadow:0_1px_10px_rgba(0,0,0,0.95)] transition-opacity duration-500",
              active ? "text-[1.125rem] font-semibold sm:text-[1.25rem]" : "opacity-0",
            )}
          >
            {anime.title}
          </h3>

          <div
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-500 ease-out",
              active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="overflow-hidden">
              <div className="flex items-center gap-2 pt-3">
                <span className="watch-pill-spring inline-flex items-center gap-1.5 rounded-[var(--radius-btn)] bg-frost px-3.5 py-1.5 text-xs font-semibold on-frost">
                  <Play className="size-3.5 translate-x-px fill-current" /> Watch
                </span>
                {anime.type && (
                  <span className="rounded-[var(--radius-btn)] border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-snow/90">
                    {anime.type}
                  </span>
                )}
                {!!anime.score && (
                  <span className="ml-auto flex items-center gap-0.5 text-[11px] font-bold text-snow/90">
                    <Star className="size-3 fill-warning text-warning" /> {anime.score}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
});

export function LatestEpisodes({ items }: { items: AnimeCardModel[] }) {
  const [active, setActive] = useState(() => Math.floor(((items?.length ?? 1) - 1) / 2));
  const [interacting, setInteracting] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);

  const len = items?.length ?? 0;
  const go = useCallback((dir: 1 | -1) => setActive((a) => (a + dir + len) % len), [len]);

  const poses = useMemo(
    () => items.map((_, i) => pose(wrapOffset(i - active, len))),
    [items, active, len],
  );

  const selectHandlers = useMemo(
    () => items.map((_, i) => () => setActive(i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [len],
  );

  const [motionOk, setMotionOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotionOk(!mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  const auto = !interacting && motionOk && len > 1;
  useEffect(() => {
    if (!auto) return;
    const id = window.setInterval(() => go(-1), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [auto, go]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, moved: false };
    setInteracting(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 60 && !d.moved) {
      d.moved = true;
      go(dx < 0 ? 1 : -1);
    }
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  useEffect(() => {
    setActive((a) => ((a % len) + len) % len);
  }, [len]);

  if (!len) return null;

  return (
    <section className="relative">
      <CinematicHeader title="Latest Episodes" icon={<Clapperboard className="size-5" />} />

      <div
        ref={stageRef}
        role="group"
        aria-roledescription="carousel"
        aria-label="Latest episodes"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerEnter={() => setInteracting(true)}
        onPointerLeave={() => {
          onPointerUp();
          setInteracting(false);
        }}
        onFocus={() => setInteracting(true)}
        onBlur={() => setInteracting(false)}
        style={{ perspective: "1800px" }}
        className="relative h-[50vw] max-h-[344px] min-h-[248px] w-full touch-pan-y select-none overflow-x-clip [transform-style:preserve-3d] focus:outline-none"
      >
        {items[active]?.poster && (
          <div
            key={items[active].id}
            aria-hidden
            className="tab-swap pointer-events-none absolute left-1/2 top-1/2 h-full w-[min(36rem,80%)] -translate-x-1/2 -translate-y-1/2 [transform:translateZ(-600px)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={items[active].poster}
              alt=""
              className="h-full w-full scale-125 rounded-full object-cover opacity-10 blur-3xl"
            />
          </div>
        )}
        {items.map((a, i) => (
          <FlowCard
            key={`${a.id}-${a.episodeNumber ?? i}`}
            anime={a}
            p={poses[i]}
            active={i === active}
            hidden={Math.abs(wrapOffset(i - active, len)) > VISIBLE}
            onSelect={selectHandlers[i]}
          />
        ))}

        <button
          onClick={() => go(-1)}
          aria-label="Previous"
          className="absolute left-1 top-1/2 z-[60] hidden -translate-y-1/2 place-items-center rounded-full p-2 text-snow/70 transition hover:scale-110 hover:text-frost sm:grid"
        >
          <ChevronLeft className="size-9 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" strokeWidth={1.5} />
        </button>
        <button
          onClick={() => go(1)}
          aria-label="Next"
          className="absolute right-1 top-1/2 z-[60] hidden -translate-y-1/2 place-items-center rounded-full p-2 text-snow/70 transition hover:scale-110 hover:text-frost sm:grid"
        >
          <ChevronRight className="size-9 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" strokeWidth={1.5} />
        </button>
      </div>

    </section>
  );
}
