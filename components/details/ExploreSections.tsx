import type { AnimeDetail } from "@/lib/providers/types";
import { getGenre, getHome, getRecommendations, safe, withTimeout } from "@/lib/api";
import { slugify } from "@/lib/utils/format";
import { Rail } from "@/components/anime/Rail";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Top10Tabs } from "@/components/home/Top10Tabs";
import { Stagger } from "@/components/motion/Stagger";

async function GenreRail({
  genre,
  excludeId,
  title,
}: {
  genre: string;
  excludeId: string;
  title: string;
}) {
  const slug = slugify(genre);
  const res = await safe(() => getGenre(slug, 1));
  if (!res.ok) return null;
  const items = res.data.results.filter((a) => a.id !== excludeId).slice(0, 16);
  if (items.length < 4) return null;
  return <Rail title={title} href={`/genre/${slug}`} items={items} />;
}

export async function ExploreSections({ anime, animeId }: { anime: AnimeDetail; animeId: string }) {
  const [homeRes, recRes] = await Promise.all([
    withTimeout(getHome(), 8_000, "home"),
    withTimeout(getRecommendations(animeId), 10_000, "recommendations"),
  ]);
  const recommendations = recRes.ok ? recRes.data.filter((a) => a.id !== animeId) : [];
  const home = homeRes.ok ? homeRes.data : null;
  const [g1, g2] = anime.genres;
  const trending = home?.trending.filter((a) => a.id !== animeId) ?? [];

  return (
    <>
      {anime.recommended.length > 0 && <Rail title="Related" items={anime.recommended} />}
      {recommendations.length > 0 && <Rail title="Recommended" items={recommendations} />}
      {g1 && <GenreRail genre={g1} excludeId={animeId} title={`More ${g1}`} />}
      {home && trending.length > 0 && (
        <div className="grid grid-cols-1 gap-x-6 gap-y-[var(--space-section)] lg:grid-cols-[minmax(0,1fr)_clamp(300px,24vw,340px)]">
          <div className="min-w-0">
            <SectionHeader title="Trending now" href="/category/most-popular" />
            <Stagger variant="rise" items=":scope > .grid > *">
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">
                {trending.slice(0, Math.min(15, Math.floor(trending.length / 5) * 5)).map((a) => (
                  <AnimeCard key={a.id} anime={a} />
                ))}
              </div>
            </Stagger>
          </div>
          <Stagger variant="side" items=".tab-swap > *">
            <Top10Tabs buckets={home.top10} limit={7} />
          </Stagger>
        </div>
      )}
      {g2 && <GenreRail genre={g2} excludeId={animeId} title={`More ${g2}`} />}
    </>
  );
}
