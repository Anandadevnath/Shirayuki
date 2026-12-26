"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, X } from "lucide-react";
import { removeProgress, type WatchEntry } from "@/lib/progress/local";
import { canonicalEpisodeId } from "@/lib/utils/episode";
import { formatTime } from "@/lib/utils/format";
import { useSessionUser } from "@/lib/auth/use-session-user";
import { SmartImage } from "@/components/ui/SmartImage";
import { Stagger } from "@/components/motion/Stagger";

interface ServerHistoryItem {
  animeId: string;
  title: string;
  poster: string | null;
  episodeId: string;
  episodeNumber: number;
  category: string;
  server: string;
  seconds: number;
  duration: number;
  progressPct: number;
  updatedAt: string;
}

type SortKey = "recent" | "title" | "progress";

function fromServer(item: ServerHistoryItem): WatchEntry {
  return {
    animeId: item.animeId,
    title: item.title,
    poster: item.poster,
    episodeId: canonicalEpisodeId(item.animeId, item.episodeId, item.episodeNumber),
    episodeNumber: item.episodeNumber,
    category: item.category,
    server: item.server,
    seconds: item.seconds,
    duration: item.duration,
    updatedAt: new Date(item.updatedAt).getTime(),
  };
}

const pctOf = (e: WatchEntry) => (e.duration > 0 ? e.seconds / e.duration : 0);

export function WatchlistClient() {
  const { status } = useSessionUser();
  const [items, setItems] = useState<WatchEntry[] | null>(null);
  const [sort, setSort] = useState<SortKey>("recent");
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "signed-out") {
      setItems([]);
      return;
    }
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/history", { cache: "no-store", signal: ctrl.signal });
        if (!res.ok) {
          setItems([]);
          return;
        }
        const json = (await res.json()) as { items?: ServerHistoryItem[] };
        setItems(
          (json.items ?? [])
            .map(fromServer)
            .filter((e) => e.duration > 0 && e.seconds / e.duration < 0.97),
        );
      } catch {
        if (!ctrl.signal.aborted) setItems([]);
      }
    })();
    return () => ctrl.abort();
  }, [status]);

  function drop(animeId: string) {
    removeProgress(animeId);
    setItems((cur) => (cur ?? []).filter((e) => e.animeId !== animeId));
    void fetch(`/api/history/${encodeURIComponent(animeId)}`, { method: "DELETE" }).catch(() => {});
  }

  function clearAll() {
    const ids = (items ?? []).map((e) => e.animeId);
    ids.forEach((id) => drop(id));
    setConfirmClear(false);
  }

  if (items === null || status === "loading") {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="aspect-video rounded-md bg-surface-2 shimmer-loop" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    const signedOut = status === "signed-out";
    return (
      <div className="stagger-rise grid place-items-center gap-3 rounded-md border border-line bg-surface/40 px-6 py-16 text-center">
        <h3 className="text-lg font-semibold">{signedOut ? "Sign in to see your list" : "Fresh snow"}</h3>
        <p className="max-w-sm text-sm text-muted">
          {signedOut
            ? "Your watch history and Continue Watching follow your account across devices."
            : "Nothing here yet. Start watching an episode and it will show up here so you can pick up where you left off."}
        </p>
        <Link
          href={signedOut ? "/login?next=%2Fwatchlist" : "/"}
          className="press text-btn mt-2 flex h-10 items-center gap-2 rounded-[var(--radius-btn)] bg-frost px-4 on-frost"
        >
          {signedOut ? "Sign in" : <><Play className="size-4 fill-current" /> Browse anime</>}
        </Link>
      </div>
    );
  }

  const sorted = [...items].sort((a, b) =>
    sort === "title" ? a.title.localeCompare(b.title) : sort === "progress" ? pctOf(b) - pctOf(a) : b.updatedAt - a.updatedAt,
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-caption text-muted">
          Sort by
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="rounded-[var(--radius-btn)] border border-line/70 bg-surface-2/60 px-2.5 py-1.5 text-meta text-snow"
          >
            <option value="recent">Recently watched</option>
            <option value="title">Title (A–Z)</option>
            <option value="progress">Most progress</option>
          </select>
        </label>
        {confirmClear ? (
          <span className="flex items-center gap-2 text-caption text-muted">
            Remove all {items.length}?
            <button type="button" onClick={clearAll} className="press rounded-[var(--radius-btn)] bg-red-500/90 px-3 py-1.5 text-meta text-white">
              Yes, clear
            </button>
            <button type="button" onClick={() => setConfirmClear(false)} className="press rounded-[var(--radius-btn)] border border-line/70 px-3 py-1.5 text-meta text-muted">
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmClear(true)} className="press rounded-[var(--radius-btn)] border border-line/70 px-3 py-1.5 text-meta text-muted hover:border-frost/50 hover:text-snow">
            Clear all
          </button>
        )}
      </div>
    <Stagger variant="rise" items=":scope > .grid > *">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {sorted.map((e) => {
          const pct = Math.min(100, Math.round((e.seconds / e.duration) * 100));
          return (
            <div
              key={e.animeId}
              className="group relative overflow-hidden rounded-md ring-1 ring-line"
            >
              <Link
                href={`/watch/${e.animeId}/${encodeURIComponent(e.episodeId)}`}
                className="relative block"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-10 rounded-md ring-1 ring-frost/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <div className="relative aspect-video bg-surface-2">
                  {e.poster && (
                    <SmartImage
                      src={e.poster}
                      alt=""
                      fill
                      sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 320px"
                      className="object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-base/95 to-transparent" />
                  <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="grid size-11 place-items-center rounded-full glass text-frost">
                      <Play className="size-5 translate-x-0.5 fill-current" />
                    </span>
                  </span>
                  <div className="absolute inset-x-0 bottom-0 p-3">
                    <p className="line-clamp-1 text-sm font-semibold text-snow">{e.title}</p>
                    <p className="text-xs text-muted">
                      EP {e.episodeNumber} · {formatTime(e.seconds)} / {formatTime(e.duration)}
                    </p>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-base/60">
                    <div className="h-full bg-frost" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
              <button
                onClick={() => drop(e.animeId)}
                aria-label={`Remove ${e.title} from watchlist`}
                className="absolute right-2 top-2 grid size-7 place-items-center rounded-full glass text-snow opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Stagger>
    </div>
  );
}
