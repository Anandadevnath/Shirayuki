import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AnimeCardModel, GenreModel } from "@/lib/providers/types";
import { SectionHeader } from "@/components/common/SectionHeader";
import { SmartImage } from "@/components/ui/SmartImage";

const FEATURED: { slug: string; hue: number }[] = [
  { slug: "action", hue: 25 },
  { slug: "adventure", hue: 75 },
  { slug: "fantasy", hue: 300 },
  { slug: "romance", hue: 350 },
  { slug: "comedy", hue: 95 },
  { slug: "sci-fi", hue: 230 },
  { slug: "slice-of-life", hue: 165 },
  { slug: "supernatural", hue: 275 },
  { slug: "mystery", hue: 255 },
  { slug: "horror", hue: 15 },
  { slug: "sports", hue: 140 },
  { slug: "drama", hue: 330 },
];

export function GenreExplorer({
  genres,
  posters,
}: {
  genres: GenreModel[];
  posters: AnimeCardModel[];
}) {
  const bySlug = new Map(genres.map((g) => [g.slug, g]));
  const tiles = FEATURED.flatMap((f) => {
    const g = bySlug.get(f.slug);
    return g ? [{ ...g, hue: f.hue }] : [];
  });
  const art = posters.filter((p) => p.poster);

  if (tiles.length < 4) return null;

  return (
    <section aria-label="Browse by genre">
      <SectionHeader title="Browse by genre" href="/category" seeAllLabel="All categories" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {tiles.map((t, i) => {
          const poster = art.length ? art[(i * 3) % art.length].poster : null;
          return (
            <li key={t.slug}>
              <Link
                href={`/genre/${t.slug}`}
                style={{ "--h": t.hue } as React.CSSProperties}
                className="group relative flex h-24 items-end overflow-hidden rounded-lg border border-line/60 p-3.5 transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-[oklch(0.75_0.12_var(--h))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost sm:h-28"
              >
                {poster && (
                  <SmartImage
                    src={poster}
                    alt=""
                    fill
                    sizes="(min-width:1280px) 16vw, (min-width:640px) 30vw, 50vw"
                    className="object-cover opacity-40 transition-transform duration-500 group-hover:scale-110"
                  />
                )}
                <span
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-tr from-[oklch(0.3_0.1_var(--h)/0.92)] via-[oklch(0.35_0.1_var(--h)/0.55)] to-base/30"
                />
                <span className="relative flex w-full items-center justify-between gap-2">
                  <span className="text-title font-bold text-snow">{t.name}</span>
                  <ArrowUpRight className="size-4 shrink-0 text-snow/60 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-snow" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
