import Link from "next/link";
import { Play, Star } from "lucide-react";
import { memo } from "react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { cn } from "@/lib/utils/cn";
import { SmartImage } from "@/components/ui/SmartImage";
import { TiltCard } from "@/components/motion/TiltCard";
import { EpBadges, TypePill } from "./Badges";

export const AnimeCard = memo(function AnimeCard({
  anime,
  variant = "poster",
  className,
  titleClassName,
  style,
  badge,
  topLeftBadge,
  revealRowClassName,
}: {
  anime: AnimeCardModel;
  variant?: "poster" | "row";
  className?: string;
  titleClassName?: string;
  style?: React.CSSProperties;
  badge?: React.ReactNode;
  topLeftBadge?: React.ReactNode;
  revealRowClassName?: string;
}) {
  if (variant === "row") {
    return (
      <Link
        href={`/anime/${anime.id}`}
        style={style}
        className={cn(
          "group flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-surface-2",
          className,
        )}
      >
        <span className="relative h-16 w-12 shrink-0 overflow-hidden rounded bg-surface-2">
          {anime.poster && (
            <SmartImage src={anime.poster} alt="" fill sizes="48px" className="object-cover" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-title line-clamp-2 text-snow group-hover:text-frost">
            {anime.title}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <TypePill type={anime.type} />
            <EpBadges sub={anime.episodes.sub} dub={anime.episodes.dub} />
          </span>
        </span>
      </Link>
    );
  }

  const epNum = typeof anime.episodeNumber === "number" ? anime.episodeNumber : null;

  const poster = anime.poster ? (
    <SmartImage
      src={anime.poster}
      alt={anime.title}
      fill
      sizes="(max-width:640px) 40vw, (max-width:1024px) 22vw, 180px"
      className="object-cover"
    />
  ) : (
    <div className="grid h-full place-items-center text-faint">No image</div>
  );

  const topRight = epNum != null ? (
    <span className="absolute right-2 top-2 rounded-md bg-frost-soft px-1.5 py-0.5 text-[11px] font-bold text-frost">
      EP {epNum}
    </span>
  ) : (
    !!anime.score && (
      <span className="absolute right-2 top-2 flex items-center gap-0.5 rounded-md bg-base/85 px-1.5 py-0.5 text-[11px] font-bold text-snow">
        <Star className="size-2.5 fill-warning text-warning" /> {anime.score}
      </span>
    )
  );

  return (
    <Link href={`/anime/${anime.id}`} style={style} className={cn("group block snap-start", className)}>
      <div className="relative transform-gpu transition-transform duration-150 ease-out group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5 group-active:translate-y-[-0.375rem]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[0.5rem] shadow-[var(--shadow-soft)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[0.5rem] opacity-0 shadow-[var(--shadow-frost)] transition-opacity duration-150 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
        />

        <TiltCard className="relative aspect-[3/4] overflow-hidden rounded-[0.5rem] bg-surface-2 ring-1 ring-line/80">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[0.5rem] ring-1 ring-frost/50 opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
          />
          <div className="absolute inset-0">
            {poster}
          </div>

          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
          />

          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-base via-base/55 to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-base via-base/75 to-transparent opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
          />

          <div className="absolute left-2.5 top-2.5">
            {topLeftBadge ?? <EpBadges sub={anime.episodes.sub} dub={anime.episodes.dub} />}
          </div>
          {topRight}

          {badge != null && (
            <div className="absolute bottom-3 left-3.5 z-[1]">{badge}</div>
          )}

          <div
            className={cn(
              "absolute inset-x-0 bottom-0 p-3.5",
              badge != null && "pl-14 sm:pl-16",
            )}
          >
            <h3
              className={cn(
                "text-title line-clamp-2 text-snow [text-shadow:0_1px_8px_rgba(0,0,0,0.9)] transition-colors group-hover:text-frost group-focus-visible:text-frost",
                titleClassName,
              )}
            >
              {anime.title}
            </h3>

            <div
              className={cn(
                "flex translate-y-1 transform-gpu items-center gap-2 pt-2.5 opacity-0 transition-[transform,opacity] duration-150 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 [@media(pointer:coarse)]:translate-y-0 [@media(pointer:coarse)]:opacity-100 motion-reduce:transition-none motion-reduce:translate-y-0 motion-reduce:opacity-100",
                revealRowClassName,
              )}
            >
              <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-btn)] bg-frost px-3 py-1 text-[11px] font-semibold on-frost">
                <Play className="size-3 translate-x-px fill-current" /> Watch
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
        </TiltCard>
      </div>
    </Link>
  );
});
