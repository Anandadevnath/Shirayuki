"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { EpBadges } from "@/components/anime/Badges";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn } from "@/lib/utils/cn";

function Meta({ anime }: { anime: AnimeCardModel }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <EpBadges sub={anime.episodes.sub} dub={anime.episodes.dub} />
      {anime.type && <span className="text-xs text-faint">{anime.type}</span>}
    </span>
  );
}

function Featured({ items, active }: { items: AnimeCardModel[]; active: number }) {
  const anime = items[active] ?? items[0];
  if (!anime) return null;

  return (
    <Link
      href={`/anime/${anime.id}`}
      className="group relative mb-1 flex h-44 flex-col justify-end gap-2 overflow-hidden rounded-sm bg-surface-2 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
    >
      {items.map((a, i) => (
        <span
          key={`${a.id}-${i}`}
          aria-hidden
          className={cn(
            "absolute inset-0 transition-opacity duration-500 ease-out motion-reduce:transition-none",
            i === active ? "opacity-100" : "opacity-0",
          )}
        >
          {a.poster && (
            <SmartImage
              src={a.poster}
              alt=""
              fill
              sizes="(min-width:1024px) 400px, 100vw"
              className="object-cover object-[center_25%] group-hover:scale-105"
            />
          )}
        </span>
      ))}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-base via-base/60 to-transparent" />
      <span key={anime.id} className="tab-swap relative flex flex-col gap-2">
        <span className="text-title line-clamp-2 font-bold text-snow group-hover:text-frost">
          {anime.title}
        </span>
        <Meta anime={anime} />
      </span>
    </Link>
  );
}

function DiscoverRow({ anime, onShow }: { anime: AnimeCardModel; onShow: () => void }) {
  return (
    <Link
      href={`/anime/${anime.id}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && onShow()}
      onFocus={onShow}
      className="group flex items-center gap-3 border-b border-line/40 py-2.5 hover:bg-surface-2/40"
    >
      <span className="relative h-[72px] w-[52px] shrink-0 overflow-hidden rounded-sm bg-surface-2 ring-1 ring-line/60 group-hover:ring-frost/60">
        {anime.poster && (
          <SmartImage
            src={anime.poster}
            alt=""
            fill
            sizes="52px"
            className="object-cover group-hover:scale-105"
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-title line-clamp-2 font-semibold text-snow group-hover:text-frost">
          {anime.title}
        </span>
        <Meta anime={anime} />
      </span>
    </Link>
  );
}

function DiscoverColumn({
  title,
  items,
  href,
}: {
  title: string;
  items: AnimeCardModel[];
  href: string;
}) {
  const [active, setActive] = useState(0);
  const shown = items.slice(0, 5);
  if (!shown.length) return null;

  return (
    <section className="glass flex flex-col rounded-[var(--radius-md)] p-4 sm:p-5" aria-label={title}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-title min-w-0 font-bold text-snow">
          {title}
        </h3>
        <Link
          href={href}
          className="tap-24 inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium text-muted transition-colors duration-200 hover:text-frost focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
        >
          View more
          <ChevronRight className="size-4" />
        </Link>
      </div>
      <Featured items={shown} active={active} />
      <ul className="flex flex-1 flex-col [&>li:last-child>a]:border-0">
        {shown.map((a, idx) => (
          <li key={`${a.id}-${idx}`}>
            <DiscoverRow anime={a} onShow={() => setActive(idx)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DiscoverColumns({
  topAiring,
  mostPopular,
  mostFavorite,
  newReleases,
}: {
  topAiring: AnimeCardModel[];
  mostPopular: AnimeCardModel[];
  mostFavorite: AnimeCardModel[];
  newReleases: AnimeCardModel[];
}) {
  const columns = [
    { title: "Top Airing", items: topAiring, href: "/category/top-airing" },
    { title: "Most Popular", items: mostPopular, href: "/category/most-popular" },
    { title: "Most Favorite", items: mostFavorite, href: "/category/most-favorite" },
    { title: "Recently Added", items: newReleases, href: "/category/new-anime" },
  ].filter((c) => c.items.length > 0);

  if (!columns.length) return null;

  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {columns.map((c) => (
        <DiscoverColumn key={c.title} title={c.title} items={c.items} href={c.href} />
      ))}
    </section>
  );
}
