"use client";

import { useEffect, useMemo, useState } from "react";
import { SmartImage } from "@/components/ui/SmartImage";
import { Star, Plus, Share2, Check } from "lucide-react";
import type { AnimeDetail } from "@/lib/providers/types";
import { cn } from "@/lib/utils/cn";
import { revealDelay } from "@/lib/utils/reveal";
import { isInList as isInListLocal, toggleList, WATCHLIST_EVENT } from "@/lib/watchlist/local";
import { COMPLETED_EVENT, isCompleted, setCompleted } from "@/lib/completed/local";
import { ReadMore } from "./ReadMore";
import { shareAnime } from "@/lib/utils/share";

type CinematicAnime = Pick<
  AnimeDetail,
  | "id"
  | "title"
  | "jname"
  | "ename"
  | "description"
  | "poster"
  | "cover"
  | "type"
  | "status"
  | "year"
  | "season"
  | "score"
  | "malScore"
  | "rating"
  | "duration"
  | "aired"
  | "genres"
  | "studios"
  | "episodes"
>;

interface CinematicInfoProps {
  anime: CinematicAnime;
  category: "sub" | "dub";
  epNum: number;
}

function formatDuration(d: number | null | undefined): string {
  if (d == null) return "—";
  if (d < 60) return `${d} min`;
  const h = Math.floor(d / 60);
  const m = d % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function formatEpisodes(
  eps: { sub: number | null; dub: number | null } | undefined,
): string {
  if (!eps) return "—";
  if (eps.sub != null && eps.dub != null) return `${eps.sub} / ${eps.dub}`;
  if (eps.sub != null) return String(eps.sub);
  if (eps.dub != null) return String(eps.dub);
  return "—";
}

function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  const isFinished =
    lower.includes("finished") || lower.includes("completed") || lower.includes("ended");
  const isAiring = lower.includes("airing") || lower.includes("ongoing");
  const isUpcoming = lower.includes("upcoming") || lower.includes("not yet");
  const cls = isFinished
    ? "border-success/30 bg-success/10 text-success"
    : isAiring
    ? "border-frost/30 bg-frost-soft text-frost"
    : isUpcoming
    ? "border-warning/30 bg-warning/10 text-warning"
    : "border-line/60 bg-surface/40 text-muted";
  const dot = isFinished
    ? "bg-success"
    : isAiring
    ? "bg-frost animate-[caret-blink_1.6s_ease-in-out_infinite]"
    : isUpcoming
    ? "bg-warning"
    : "bg-faint";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 text-[11px] font-semibold",
        cls,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot)} />
      {status}
    </span>
  );
}

function Fact({
  label,
  value,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">{label}</p>
      <p
        className={cn(
          "mt-1 flex items-center gap-1.5 text-lg font-semibold leading-none text-snow [overflow-wrap:anywhere]",
          accent && "text-warning",
        )}
      >
        {accent && <Star className="size-4 fill-current" />}
        {value}
      </p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2 text-sm">
      <dt className="shrink-0 text-faint">{label}</dt>
      <dd className="min-w-0 whitespace-nowrap font-medium text-snow/90">{value}</dd>
    </div>
  );
}

export default function CinematicInfo({ anime, category, epNum }: CinematicInfoProps) {
  const synonyms = useMemo(
    () => [...new Set([anime.jname, anime.ename].filter(Boolean) as string[])],
    [anime.jname, anime.ename],
  );
  const premiered = [anime.season, anime.year].filter(Boolean).join(" ");
  const score =
    typeof anime.score === "number" && anime.score > 0
      ? anime.score.toFixed(1)
      : anime.malScore
        ? String(anime.malScore)
        : null;
  const episodes = formatEpisodes(anime.episodes);
  const duration = formatDuration(anime.duration);
  const studio = anime.studios?.join(", ") ?? "";
  const genres = anime.genres ?? [];
  const status = anime.status ?? "";
  const backdrop = anime.cover ?? anime.poster;

  const facts = [
    score && { label: anime.malScore ? "MAL score" : "Score", value: score, accent: true },
    { label: "Type", value: anime.type ?? "TV" },
    episodes !== "—" && { label: "Episodes", value: episodes },
    duration !== "—" && { label: "Duration", value: duration },
  ].filter(Boolean) as { label: string; value: string; accent?: boolean }[];

  const details = [
    { label: "Aired", value: anime.aired ?? "" },
    { label: "Premiered", value: premiered },
    { label: "Rating", value: anime.rating ?? "" },
    { label: "Studio", value: studio },
  ].filter((d) => d.value);

  return (
    <section className="laser-frame glass relative isolate mt-6 overflow-hidden rounded-[var(--radius-sm)] bg-transparent">
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 -z-10 w-full opacity-25 md:w-[55%] md:opacity-100 md:[mask-image:linear-gradient(to_right,transparent,black_70%)]"
      >
        {backdrop && (
          <SmartImage
            src={backdrop}
            alt=""
            fill
            priority
            sizes="(min-width:768px) 55vw, 100vw"
            quality={80}
            className="object-cover object-[center_30%]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-base/60 via-transparent to-base/30" />
      </div>

      <div className="flex flex-col gap-5 px-5 py-6 sm:px-8 sm:py-8 md:min-h-[22rem] md:justify-center lg:px-12 lg:py-10">
        {anime.poster && (
          <div className="reveal md:hidden" style={revealDelay(60)}>
            <div className="relative aspect-[2/3] w-32 overflow-hidden rounded-[var(--radius-sm)] ring-1 ring-frost/25 shadow-[var(--shadow-soft)]">
              <SmartImage src={anime.poster} alt={anime.title} fill sizes="128px" quality={85} className="object-cover" />
            </div>
          </div>
        )}

        <div className="flex min-w-0 max-w-2xl flex-col gap-4">
          <div className="title-rise flex flex-wrap items-center gap-x-3 gap-y-2" style={revealDelay(90)}>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-frost">
              Episode {epNum} · {category === "dub" ? "Dubbed" : "Subtitled"}
            </span>
            {status && <StatusBadge status={status} />}
          </div>

          <div className="title-rise" style={revealDelay(120)}>
            <h3 className="text-display text-balance text-snow">{anime.title}</h3>
            {synonyms.length > 0 && (
              <p className="mt-1.5 truncate text-sm italic text-faint">{synonyms.join(", ")}</p>
            )}
          </div>

          {facts.length > 0 && (
            <div className="title-rise flex flex-wrap gap-x-9 gap-y-4" style={revealDelay(180)}>
              {facts.map((f) => (
                <Fact key={f.label} {...f} />
              ))}
            </div>
          )}

          {genres.length > 0 && (
            <p className="title-rise text-sm font-medium text-frost/90" style={revealDelay(240)}>
              {genres.join("  ·  ")}
            </p>
          )}

          {anime.description && (
            <div className="title-rise" style={revealDelay(300)}>
              <ReadMore text={anime.description} clamp={3} />
            </div>
          )}

          {details.length > 0 && (
            <dl
              className="title-rise flex flex-wrap gap-x-7 gap-y-1.5 border-t border-line/40 pt-4"
              style={revealDelay(360)}
            >
              {details.map((d) => (
                <Detail key={d.label} {...d} />
              ))}
            </dl>
          )}

          <ActionButtons anime={anime} />
        </div>
      </div>
    </section>
  );
}

function ActionButtons({
  anime,
}: {
  anime: Pick<CinematicAnime, "id" | "title" | "poster" | "type">;
}) {
  const [inList, setInList] = useState(false);
  const [done, setDone] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setInList(isInListLocal(anime.id));
      setDone(isCompleted(anime.id));
    };
    sync();
    window.addEventListener(WATCHLIST_EVENT, sync);
    window.addEventListener(COMPLETED_EVENT, sync);
    return () => {
      window.removeEventListener(WATCHLIST_EVENT, sync);
      window.removeEventListener(COMPLETED_EVENT, sync);
    };
  }, [anime.id]);

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  return (
    <>
      <div
        className="title-rise flex flex-wrap gap-2 pt-1"
        style={revealDelay(440)}
      >
        <button
          type="button"
          onClick={() => {
            const added = toggleList({
              id: anime.id,
              title: anime.title,
              poster: anime.poster ?? null,
              type: anime.type ?? null,
            });
            flashToast(added ? "Added to Watchlist" : "Removed from Watchlist");
          }}
          aria-pressed={inList}
          className={cn(
            "press text-btn group inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3.5 transition-colors duration-300",
            inList
              ? "border-frost/70 bg-frost/30 text-snow"
              : "border-frost/40 bg-frost/10 text-frost hover:border-frost/70 hover:bg-frost/20",
          )}
        >
          {inList ? <Check className="size-3.5" /> : <Plus className="size-3.5 transition-transform group-hover:rotate-90" />}
          {inList ? "In Watchlist" : "Watchlist"}
        </button>
        <button
          type="button"
          onClick={() => void shareAnime(anime, flashToast)}
          className="press text-btn group inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-sm)] border border-line/60 bg-surface/60 px-3.5 text-muted transition-colors duration-300 hover:border-frost/30 hover:bg-surface-2/60 hover:text-snow"
        >
          <Share2 className="size-3.5" />
          Share
        </button>
        <button
          type="button"
          onClick={() => {
            const next = !done;
            setCompleted(anime.id, next);
            setDone(next);
            flashToast(next ? "Marked as completed" : "Marked as in progress");
          }}
          aria-pressed={done}
          className={cn(
            "press text-btn group inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-sm)] border px-3.5 transition-colors duration-300",
            done
              ? "border-success/50 bg-success/15 text-success"
              : "border-line/60 bg-surface/60 text-muted hover:border-success/40 hover:bg-success/10 hover:text-success",
          )}
        >
          <Check className="size-3.5" />
          {done ? "Completed" : "Mark complete"}
        </button>
      </div>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="title-rise mt-2 inline-flex items-center gap-2 rounded-sm border border-frost/40 bg-frost-soft px-3 py-1.5 text-xs font-semibold text-frost"
        >
          {toast}
        </div>
      )}
    </>
  );
}
