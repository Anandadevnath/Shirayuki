"use client";

import Link from "next/link";
import { useState } from "react";
import { Compass, Star } from "lucide-react";

import { EpBadges } from "@/components/anime/Badges";
import { SectionHeader } from "@/components/common/SectionHeader";
import { TabBar, useTabIndicator } from "@/components/common/TabIndicator";
import { SmartImage } from "@/components/ui/SmartImage";
import type { AnimeCardModel } from "@/lib/providers/types";
import { cn } from "@/lib/utils/cn";
export interface DiscoverList {
  title: string;
  items: AnimeCardModel[];
  href: string;
}

export function DiscoverShelf({ lists }: { lists: DiscoverList[] }) {
  const filled = lists.filter((l) => l.items.length > 0);
  const [selected, setSelected] = useState(filled[0]?.title ?? "");
  const current = filled.find((l) => l.title === selected) ?? filled[0];
  const { bindTrack, bindBtn, barStyle } = useTabIndicator(current?.title ?? "");

  if (!current) return null;

  return (
    <section aria-label="Discover">
      <SectionHeader
        title="Discover"
        icon={<Compass className="size-5" />}
        href={current.href}
        seeAllLabel="View more"
      />
      <div className="mb-5 overflow-x-auto [scrollbar-width:none]">
        <div ref={bindTrack} className="relative mx-auto flex w-max gap-6 text-sm font-semibold">
          {filled.map((l) => (
            <button
              key={l.title}
              ref={bindBtn(l.title)}
              type="button"
              aria-pressed={l === current}
              onClick={() => setSelected(l.title)}
              className={cn(
                "whitespace-nowrap pb-2.5 pt-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost",
                l === current ? "text-frost" : "text-muted hover:text-snow",
              )}
            >
              {l.title}
            </button>
          ))}
          <TabBar barStyle={barStyle} />
        </div>
      </div>
      <ol
        key={current.title}
        className="tab-swap grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
      >
        {current.items.map((a, i) => (
          <li key={a.id} className="min-w-0">
            <Link href={`/anime/${a.id}`} className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-frost">
              <span className="relative block aspect-[3/5] overflow-hidden rounded-lg bg-surface-2 shadow-[var(--shadow-soft)] transition-transform duration-300 ease-out group-hover:-translate-y-1.5 motion-reduce:transform-none">
                {a.poster && (
                  <SmartImage
                    src={a.poster}
                    alt=""
                    fill
                    sizes="(min-width:1024px) 320px, 50vw"
                    className="object-cover object-[center_25%] group-hover:scale-105"
                  />
                )}
                <span className="absolute inset-x-0 bottom-0 flex items-start gap-3 bg-gradient-to-t from-base via-base/85 to-transparent p-3 pt-16">
                  <span aria-hidden className="w-6 shrink-0 text-center font-display text-3xl font-bold leading-none text-frost">
                    {i + 1}
                  </span>
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="text-title line-clamp-2 font-semibold text-snow transition-colors group-hover:text-frost">
                      {a.title}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
                      {a.type}
                      <EpBadges sub={a.episodes.sub} dub={a.episodes.dub} />
                    </span>
                  </span>
                </span>
                <span aria-hidden className="absolute inset-0 rounded-lg ring-1 ring-inset ring-white/10 transition-colors duration-300 group-hover:ring-frost/70" />
                {!!a.score && (
                  <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-base/85 px-1.5 py-0.5 text-[11px] font-bold text-snow">
                    <Star className="size-2.5 fill-warning text-warning" /> {a.score}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
