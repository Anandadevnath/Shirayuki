"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Search,
  Star,
  CornerDownLeft,
  ArrowRight,
} from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { AnimatePresence, motion } from "motion/react";
import { DURATION, EASE, SPRING, overlayBackdrop, overlayPanel } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils/cn";
import {
  hasSearchIndexCache,
  loadSearchIndex,
  type SearchIndexEntry,
} from "@/lib/search";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface IndexedHit {
  entry: SearchIndexEntry;
  score: number;
}

function searchLocal(entries: SearchIndexEntry[], raw: string, limit = 8): IndexedHit[] {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const hits: IndexedHit[] = [];

  for (const e of entries) {
    const title = (e.title ?? "").toLowerCase();
    const jname = (e.jname ?? "").toLowerCase();
    let score = 0;
    let allMatched = true;

    for (const t of terms) {
      let bestTerm = 0;
      if (title === t) bestTerm = 1000;
      else if (title.startsWith(t)) bestTerm = 500;
      else if (new RegExp(`\\b${escapeRegex(t)}`).test(title)) bestTerm = 250;
      else if (title.includes(t)) bestTerm = 100;
      else if (jname && jname.includes(t)) bestTerm = 40;
      if (bestTerm === 0) {
        allMatched = false;
        break;
      }
      score += bestTerm;
    }

    if (allMatched && score > 0) {
      if (typeof e.score === "number") score += Math.min(e.score, 20);
      hits.push({ entry: e, score });
    }
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatEpisodes(ep: { sub: number | null; dub: number | null }): string | null {
  const parts: string[] = [];
  if (typeof ep.sub === "number") parts.push(String(ep.sub));
  if (typeof ep.dub === "number" && ep.dub !== ep.sub) parts.push(String(ep.dub));
  return parts.length > 0 ? parts.join(" · ") : null;
}

const RECENT_KEY = "shirayuki:recent-searches";

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

function pushRecent(term: string) {
  const t = term.trim().slice(0, 80);
  if (t.length < 2) return;
  try {
    const next = [t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
}

export function CommandPalette({ open, onOpenChange }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [localResults, setLocalResults] = useState<SearchIndexEntry[]>([]);
  const [netResults, setNetResults] = useState<AnimeCardModel[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [indexReady, setIndexReady] = useState(hasSearchIndexCache());
  const netCache = useRef(new Map<string, AnimeCardModel[]>());
  const networkSeq = useRef(0);
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setRecent(readRecent());
      setQ("");
      setLocalResults([]);
      setNetResults([]);
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
      loadSearchIndex().then((entries) => {
        setIndexReady(true);
        setLocalResults(entries.slice(0, 6));
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    void loadSearchIndex().then((entries) => {
      if (!open) return;
      if (!term) {
        setLocalResults(entries.slice(0, 6));
        return;
      }
      setLocalResults(searchLocal(entries, term).map((h) => h.entry));
      setActive(0);
    });
  }, [q, open]);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (term.length < 2) {
      setNetResults([]);
      setLoading(false);
      return;
    }
    const cached = netCache.current.get(term);
    if (cached) {
      setNetResults(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    const seq = ++networkSeq.current;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(term)}`, {
          signal: ctrl.signal,
        });
        const json = (await res.json()) as { results: AnimeCardModel[] };
        if (seq !== networkSeq.current) return;
        const results = json.results ?? [];
        netCache.current.set(term, results);
        setNetResults(results);
        setActive(0);
      } catch {
      } finally {
        if (seq === networkSeq.current) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, open]);

  const merged = useMemo(() => {
    const seen = new Set(localResults.map((r) => r.id));
    const extra = netResults.filter((r) => !seen.has(r.id));
    return [...localResults, ...extra].slice(0, 10);
  }, [localResults, netResults]);

  const go = useCallback(
    (id: string) => {
      pushRecent(q);
      onOpenChange(false);
      router.push(`/anime/${id}`);
    },
    [onOpenChange, router, q],
  );

  function submitSearch() {
    const term = q.trim();
    pushRecent(term);
    onOpenChange(false);
    router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/az/all");
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onOpenChange(false);
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, merged.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (merged[active]) go(merged[active].id);
      else submitSearch();
    }
  }

  const empty = q.trim().length === 0;
  const trimmed = q.trim();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Search"
        >
          <motion.button
            variants={overlayBackdrop}
            initial="hidden"
            animate="show"
            exit="hidden"
            transition={{ duration: DURATION.base, ease: EASE.out }}
            className="palette-backdrop absolute inset-0 cursor-default bg-base/55 backdrop-blur-2xl"
            aria-label="Close search"
            onClick={() => onOpenChange(false)}
          />

          <motion.div
            variants={overlayPanel}
            initial="hidden"
            animate="show"
            exit="hidden"
            transition={SPRING.panel}
            className="palette-panel laser-frame glass relative bg-base/75 [-webkit-backdrop-filter:none] [backdrop-filter:none] w-full max-w-2xl overflow-hidden rounded-[3px] shadow-[var(--shadow-frost)]"
          >
        <div className="relative flex items-center gap-3 px-5">
          <Search
            className={cn(
              "size-5 shrink-0",
              trimmed ? "text-frost" : "text-faint",
            )}
          />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search anime…"
            className="h-14 w-full bg-transparent text-body text-snow outline-none focus-visible:outline-none placeholder:text-faint"
            aria-label="Search anime"
            autoComplete="off"
            spellCheck={false}
          />
          {loading ? (
            <FrostDots />
          ) : trimmed ? (
            <kbd className="hidden rounded-sm border border-frost/30 px-2 py-0.5 font-accent text-[11px] text-frost/80 sm:inline-flex sm:items-center sm:gap-0.5">
              <CornerDownLeft className="size-3" />
            </kbd>
          ) : (
            <kbd className="hidden rounded-sm border border-line/80 bg-base/40 px-2 py-0.5 font-accent text-[11px] text-faint sm:inline">
              ⌘K
            </kbd>
          )}
        </div>

        <div className="relative h-px overflow-hidden">
          <div className="h-px bg-line/40" />
          <div
            aria-hidden
            className={cn(
              "absolute inset-x-5 top-0 h-px origin-left bg-gradient-to-r from-transparent via-frost to-transparent transition-transform duration-500 ease-out",
              trimmed ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
            )}
          />
        </div>

        {(merged.length > 0 || empty) && (
          <div className="flex items-center justify-between px-5 pt-3 pb-2">
            <span className="text-label text-faint">
              {empty ? "Featured this season" : "Suggestions"}
            </span>
            <span className="font-accent text-[11px] tabular-nums text-faint/70">
              {merged.length > 0 ? merged.length : indexReady ? "" : "…"}
            </span>
          </div>
        )}

        <div className="no-scrollbar max-h-[64vh] overflow-y-auto pb-12">
          {empty && recent.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
              <span className="text-label text-faint">Recent</span>
              {recent.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setQ(r)}
                  className="rounded-full border border-line/70 px-3 py-1 text-caption text-muted transition-colors hover:border-frost/50 hover:text-snow"
                >
                  {r}
                </button>
              ))}
            </div>
          )}
          {!empty && merged.length === 0 && !loading && indexReady && (
            <p className="px-5 py-8 text-center text-sm text-faint">
              No matches.{" "}
              <button
                onClick={submitSearch}
                className="text-frost underline-offset-4 hover:underline"
              >
                Search the full catalogue →
              </button>
            </p>
          )}

          <ul className="flex flex-col">
            {merged.map((r, i) => (
              <ResultRow
                key={r.id}
                r={r}
                index={i}
                isActive={i === active}
                term={trimmed}
                onHover={setActive}
                onGo={go}
              />
            ))}
          </ul>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-gradient-to-t from-base/95 via-base/70 to-transparent px-5 py-2.5 text-[11px] text-faint">
          <button
            onClick={submitSearch}
            className="pointer-events-auto group inline-flex items-center gap-2 rounded-sm border border-frost/40 bg-base/40 px-3 py-1 font-accent text-[11px] font-semibold text-frost transition-colors hover:border-frost/70 hover:text-snow"
          >
            See all results
            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
        </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

const ResultRow = memo(function ResultRow({
  r,
  index,
  isActive,
  term,
  onHover,
  onGo,
}: {
  r: { id: string; title: string; jname?: string | null; poster?: string | null; score?: number | null; type?: string | null; episodes: { sub: number | null; dub: number | null } };
  index: number;
  isActive: boolean;
  term: string;
  onHover: (i: number) => void;
  onGo: (id: string) => void;
}) {
  const epText = formatEpisodes(r.episodes);
  const hasMeta = typeof r.score === "number" || epText || r.type;
  return (
    <li className="border-b border-line/30 last:border-b-0">
      <button
        onMouseEnter={() => onHover(index)}
        onClick={() => onGo(r.id)}
        className={cn(
          "group relative flex w-full items-center gap-4 overflow-hidden px-5 py-2.5 text-left",
          isActive ? "bg-frost-soft/60" : "hover:bg-frost-soft/30",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-2 left-0 w-[2px] origin-top bg-gradient-to-b from-frost via-frost-deep to-transparent",
            isActive ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0",
          )}
        />
        <span className="relative h-14 w-10 shrink-0 overflow-hidden bg-surface-2 ring-1 ring-line/60">
          {r.poster && (
            <Image src={r.poster} alt="" fill sizes="40px" className="object-cover" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              "text-title block truncate",
              isActive ? "text-frost" : "text-snow",
            )}
          >
            {highlight(r.title, term)}
          </span>
          {r.jname && (
            <span className="text-caption mt-1 block truncate text-faint">
              {highlight(r.jname, term)}
            </span>
          )}
        </span>
        {hasMeta && (
          <span className="text-caption flex shrink-0 items-center gap-2.5 tabular-nums text-faint">
            {typeof r.score === "number" && (
              <span className="flex items-center gap-1 font-semibold text-snow/90">
                <Star className="size-3.5 fill-warning text-warning" />
                {r.score.toFixed(1)}
              </span>
            )}
            {epText && <span className="font-accent text-faint">{epText}</span>}
            {r.type && (
              <span className="font-accent text-[11px] text-faint/80">{r.type}</span>
            )}
          </span>
        )}
      </button>
    </li>
  );
});

function FrostDots() {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block size-1.5 rounded-full bg-frost/80"
          style={{
            animation: "shimmer-dot 1.1s ease-in-out infinite",
            animationDelay: `${i * 0.18}s`,
          }}
        />
      ))}
    </span>
  );
}

function highlight(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;
  const safe = escapeRegex(q);
  const parts = text.split(new RegExp(`(${safe})`, "ig"));
  return parts.map((p, i) =>
    p.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={i}
        className="rounded-sm bg-frost/20 px-0.5 text-frost"
      >
        {p}
      </mark>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}
