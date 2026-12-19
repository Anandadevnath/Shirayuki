import Link from "next/link";
import type { AnimeCardModel } from "@/lib/providers/types";
import { EpBadges } from "@/components/anime/Badges";
import { SmartImage } from "@/components/ui/SmartImage";

export function RankRow({ anime, rank }: { anime: AnimeCardModel; rank?: number }) {
  return (
    <Link
      href={`/anime/${anime.id}`}
      className="group -mx-2 flex items-center gap-3 rounded-none px-2 py-1.5 hover:bg-white/[0.015]"
    >
      {rank != null && (
        <span
          aria-hidden
          className="w-6 shrink-0 text-right font-display text-xl font-bold leading-none text-frost/60 group-hover:text-frost"
        >
          {rank}
        </span>
      )}

      <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-surface-2">
        {anime.poster && (
          <SmartImage
            src={anime.poster}
            alt=""
            fill
            sizes="40px"
            className="object-cover group-hover:scale-105"
          />
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-title line-clamp-2 text-snow group-hover:text-frost">
          {anime.title}
        </span>
        <span className="text-caption flex flex-wrap items-center gap-1.5">
          <EpBadges sub={anime.episodes.sub} dub={anime.episodes.dub} />
          {anime.type && (
            <>
              <span className="text-faint/60">•</span>
              <span className="font-medium text-muted">{anime.type}</span>
            </>
          )}
        </span>
      </span>
    </Link>
  );
}
