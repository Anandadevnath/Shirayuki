"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Play, Search } from "lucide-react";
import type { EpisodeModel } from "@/lib/providers/types";
import { SectionHeader } from "@/components/common/SectionHeader";
import { getProgress } from "@/lib/progress/local";
import { cn } from "@/lib/utils/cn";

const RANGE = 100;
const PAGE = 20;
const CHIP_LIMIT = 4;

export function EpisodeExplorer({
  animeId,
  episodes,
}: {
  animeId: string;
  episodes: EpisodeModel[];
}) {
  const [query, setQuery] = useState("");
  const [range, setRange] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const [current, setCurrent] = useState<string | null>(null);

  const ranges = useMemo(() => {
    const out: { label: string; items: EpisodeModel[] }[] = [];
    for (let i = 0; i < episodes.length; i += RANGE) {
      const slice = episodes.slice(i, i + RANGE);
      out.push({
        label: `${slice[0]?.number}–${slice[slice.length - 1]?.number}`,
        items: slice,
      });
    }
    return out.length ? out : [{ label: "—", items: [] }];
  }, [episodes]);

  useEffect(() => {
    const id = getProgress(animeId)?.episodeId ?? null;
    setCurrent(id);
    const idx = id ? episodes.findIndex((e) => e.episodeId === id) : -1;
    if (idx >= 0) {
      setRange(Math.floor(idx / RANGE));
      setShown(Math.max(PAGE, Math.ceil(((idx % RANGE) + 1) / PAGE) * PAGE));
    }
  }, [animeId, episodes]);

  const pick = (i: number) => {
    setRange(i);
    setShown(PAGE);
  };

  const q = query.trim().toLowerCase();
  const pool = useMemo(() => {
    if (!q) return ranges[range]?.items ?? [];
    return episodes.filter(
      (e) => String(e.number).includes(q) || (e.title ?? "").toLowerCase().includes(q),
    );
  }, [ranges, range, q, episodes]);
  const visible = pool.slice(0, q ? RANGE : shown);
  const latest = episodes[episodes.length - 1];

  return (
    <section aria-label="Episodes">
      <SectionHeader title={episodes.length ? `Episodes (${episodes.length})` : "Episodes"} />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        {ranges.length > CHIP_LIMIT ? (
          <label className="relative">
            <span className="sr-only">Episode range</span>
            <select
              value={range}
              onChange={(e) => pick(Number(e.target.value))}
              className="h-9 cursor-pointer appearance-none rounded-[var(--radius-btn)] border border-field bg-surface/60 pl-3 pr-9 font-accent text-sm text-snow outline-none focus-visible:border-frost"
            >
              {ranges.map((r, i) => (
                <option key={r.label} value={i} className="bg-base">
                  Episodes {r.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          </label>
        ) : (
          ranges.length > 1 && (
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {ranges.map((r, i) => (
                <button
                  key={r.label}
                  onClick={() => pick(i)}
                  aria-pressed={i === range}
                  className={cn(
                    "shrink-0 rounded-[var(--radius-btn)] px-3 py-1.5 font-accent text-xs transition-colors",
                    i === range
                      ? "bg-frost-soft text-frost"
                      : "border border-line text-muted hover:text-snow",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )
        )}
        {latest && ranges.length > 1 && (
          <Link
            href={`/watch/${animeId}/${encodeURIComponent(latest.episodeId)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-btn)] border border-frost/40 bg-frost-soft px-3 text-sm font-medium text-frost transition-colors hover:bg-frost/20"
          >
            <Play className="size-3.5 fill-current" /> Latest · Ep {latest.number}
          </Link>
        )}
        <div className="ml-auto flex items-center gap-2 rounded-[var(--radius-btn)] border border-field bg-surface/60 px-3">
          <Search className="size-4 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find episode…"
            className="h-9 w-40 bg-transparent text-sm outline-none placeholder:text-faint"
            aria-label="Find episode"
          />
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {visible.map((e) => (
          <li key={e.episodeId}>
            <Link
              href={`/watch/${animeId}/${encodeURIComponent(e.episodeId)}`}
              className={cn(
                "group flex items-center gap-2.5 rounded-[0.5rem] border bg-surface/40 px-3 py-2.5 transition-colors hover:border-frost/40 hover:bg-surface-2",
                e.episodeId === current ? "border-frost/50 bg-frost-soft/40" : "border-line",
              )}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-base/60 font-accent text-xs font-bold text-frost">
                {e.number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-meta line-clamp-1 text-snow group-hover:text-frost">
                  {e.title ?? `Episode ${e.number}`}
                </span>
                {e.episodeId === current && (
                  <span className="text-[11px] font-semibold text-frost">Last watched</span>
                )}
              </span>
              <Play className="size-3.5 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>

      {!q && shown < pool.length && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="press text-btn flex h-10 items-center gap-2 rounded-[var(--radius-btn)] border border-line/60 bg-surface/50 px-5 text-muted transition-colors hover:border-frost/40 hover:text-frost"
          >
            Show more ({pool.length - shown} left)
          </button>
        </div>
      )}

      {visible.length === 0 && (
        <p className="text-desc rounded-md border border-line bg-surface/40 px-4 py-8 text-center text-muted">
          No episodes match “{query}”.
        </p>
      )}
    </section>
  );
}
