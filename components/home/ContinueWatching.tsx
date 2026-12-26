"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, History, Play, X } from "lucide-react";
import { removeProgress, type WatchEntry } from "@/lib/progress/local";
import { useSessionUser } from "@/lib/auth/use-session-user";
import { formatTime } from "@/lib/utils/format";
import { Stagger } from "@/components/motion/Stagger";
import { RAIL_FADE_BOTH } from "@/components/common/RailShell";
import { SectionHeader } from "@/components/common/SectionHeader";
import { SmartImage } from "@/components/ui/SmartImage";

const RAIL_LIMIT = 12;

export function ContinueWatching() {
  const [items, setItems] = useState<WatchEntry[]>([]);
  const railRef = useRef<HTMLDivElement>(null);
  const { status } = useSessionUser();

  useEffect(() => {
    if (status !== "signed-in") {
      setItems([]);
      return;
    }
    const ctrl = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/history", { cache: "no-store", signal: ctrl.signal });
        if (!res.ok) return;
        const json = (await res.json()) as { items?: WatchEntry[] };
        const rows = json.items ?? [];
        setItems(
          rows
            .filter((e) => e.duration > 0 && e.seconds / e.duration < 0.97)
            .sort((a, b) => Number(new Date(b.updatedAt)) - Number(new Date(a.updatedAt))),
        );
      } catch {
      }
    })();
    return () => ctrl.abort();
  }, [status]);

  if (status !== "signed-in" || !items.length) return null;

  function drop(animeId: string) {
    removeProgress(animeId);
    setItems((cur) => cur.filter((e) => e.animeId !== animeId));
    void fetch(`/api/history/${encodeURIComponent(animeId)}`, { method: "DELETE" }).catch(() => {});
  }

  const scrollRail = (dir: 1 | -1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const visible = items.slice(0, RAIL_LIMIT);
  const overflow = items.length - visible.length;

  return (
    <section>
      <SectionHeader title="Continue Watching" icon={<History className="size-5" />}>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => scrollRail(-1)}
            aria-label="Scroll Continue Watching left"
            className="grid size-9 place-items-center rounded-full glass text-muted hover:border-frost/40 hover:text-snow active:scale-90"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            onClick={() => scrollRail(1)}
            aria-label="Scroll Continue Watching right"
            className="grid size-9 place-items-center rounded-full bg-frost on-frost transition-transform duration-200 hover:scale-105 active:scale-90"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </SectionHeader>
      <Stagger variant="left" items=".overflow-x-auto > *">
        <div
          ref={railRef}
          className="no-scrollbar flex gap-3 overflow-x-auto px-0.5 py-1"
          style={{ maskImage: RAIL_FADE_BOTH, WebkitMaskImage: RAIL_FADE_BOTH }}
        >
          {visible.map((e) => {
            const pct = Math.min(100, Math.round((e.seconds / e.duration) * 100));
            return (
              <div
                key={e.animeId}
                  className="group relative w-[62vw] shrink-0 sm:w-[280px]"
              >
                <Link
                  href={`/watch/${e.animeId}/${encodeURIComponent(e.episodeId)}`}
                  className="relative block overflow-hidden rounded-md ring-1 ring-line"
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 z-10 rounded-md ring-1 ring-frost/40 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                  />
                  <div className="relative aspect-video bg-surface-2">
                    {e.poster && (
                      <SmartImage
                        src={e.poster}
                        alt=""
                        fill
                        sizes="(max-width:640px) 62vw, 280px"
                        className="object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-base/95 to-transparent" />
                    <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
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
                    <div className="absolute inset-x-0 bottom-0 h-1.5 bg-base/70">
                      <div className="h-full bg-frost" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </Link>
                <button
                  onClick={() => drop(e.animeId)}
                  aria-label={`Remove ${e.title} from continue watching`}
                  className="absolute right-2 top-2 grid size-7 place-items-center rounded-full glass text-snow opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      </Stagger>
      {overflow > 0 && (
        <div className="mt-2 text-right">
          <Link
            href="/watchlist"
            className="text-xs font-medium text-muted transition-colors hover:text-frost"
          >
            Show all ({items.length})
          </Link>
        </div>
      )}
    </section>
  );
}
