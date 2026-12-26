"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Film, Play } from "lucide-react";
import type { SeasonModel } from "@/lib/providers/types";
import { SectionHeader } from "@/components/common/SectionHeader";
import { SmartImage } from "@/components/ui/SmartImage";
import { EpBadges } from "@/components/anime/Badges";
import { COMPLETED_EVENT, isCompleted } from "@/lib/completed/local";
import { getProgress } from "@/lib/progress/local";
import { nextUpIndex, orderSeasons } from "@/lib/utils/seasons";
import { cn } from "@/lib/utils/cn";
import { Stagger } from "@/components/motion/Stagger";

export function WatchOrder({ items }: { items: SeasonModel[] }) {
  const ordered = useMemo(() => orderSeasons(items), [items]);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [started, setStarted] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const sync = () => {
      setDone(new Set(ordered.filter((s) => isCompleted(s.id)).map((s) => s.id)));
      setStarted(new Set(ordered.filter((s) => getProgress(s.id)).map((s) => s.id)));
    };
    sync();
    window.addEventListener(COMPLETED_EVENT, sync);
    return () => window.removeEventListener(COMPLETED_EVENT, sync);
  }, [ordered]);

  const next = nextUpIndex(ordered, (id) => done.has(id));

  return (
    <section aria-labelledby="watch-order-title">
      <SectionHeader title="Watch order" />
      <p id="watch-order-title" className="-mt-2 mb-4 text-caption text-faint">
        Seasons and movies in the order to watch them.
      </p>
      <Stagger variant="rise" items=":scope > ol > li">
        <ol className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((s, i) => {
            const isNext = i === next;
            const label = s.isCurrent
              ? "Now viewing"
              : done.has(s.id)
                ? "Watched"
                : isNext
                  ? "Watch next"
                  : i === 0 && !started.has(s.id)
                    ? "Start here"
                    : started.has(s.id)
                      ? "Started"
                      : null;
            return (
              <li key={s.id}>
                <Link
                  href={`/anime/${s.id}`}
                  aria-current={s.isCurrent ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-[0.5rem] border bg-surface/60 p-2.5 transition-colors hover:border-frost/50",
                    s.isCurrent ? "border-frost/60 bg-frost-soft/40" : isNext ? "border-frost/40" : "border-line/70",
                  )}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-base/80 font-accent text-meta font-bold text-frost">
                    {i + 1}
                  </span>
                  <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-sm bg-surface-2 ring-1 ring-line">
                    {s.poster && <SmartImage src={s.poster} alt="" fill sizes="44px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-meta font-semibold leading-tight text-snow group-hover:text-frost">
                      {s.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-faint">
                      {s.isMovie && (
                        <span className="inline-flex items-center gap-1"><Film className="size-3" /> Movie</span>
                      )}
                      {!s.isMovie && s.type && <span>{s.type}</span>}
                      {s.year && <span>{s.year}</span>}
                      <EpBadges sub={s.episodes.sub} dub={s.episodes.dub} />
                    </span>
                  </span>
                  {label && (
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-bold",
                        isNext || s.isCurrent ? "bg-frost/90 on-frost" : "bg-base/70 text-muted",
                      )}
                    >
                      {done.has(s.id) ? <Check className="size-3" /> : isNext || s.isCurrent ? <Play className="size-2.5 fill-current" /> : null}
                      {label}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </Stagger>
    </section>
  );
}
