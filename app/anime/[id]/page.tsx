import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  getAnime,
  getEpisodes,
  getAnimeSeasons,
  getAnimeArt,
  safe,
  withTimeout,
  type AnimeArtBundle,
  type Result,
  type SeasonModel,
} from "@/lib/api";
import { DetailBackdrop } from "@/components/details/DetailBackdrop";
import { HeroSection } from "@/components/details/HeroSection";
import { DetailsInfo } from "@/components/details/DetailsInfo";
import { NextEpisodeSection } from "@/components/details/NextEpisodeSection";
import { EpisodeExplorer } from "@/components/details/EpisodeExplorer";
import { CharacterCarousel } from "@/components/details/CharacterCarousel";
import { VoiceActorRail } from "@/components/details/VoiceActorRail";
import { WatchOrder } from "@/components/details/WatchOrder";
import { ExploreSections } from "@/components/details/ExploreSections";
import { truncate } from "@/lib/utils/format";
import { jsonLdHtml } from "@/lib/utils/jsonld";
import { isAiringStatus, yearFromAired } from "@/lib/utils/detail";
import { Skeleton } from "@/components/ui/Skeleton";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const res = await safe(() => getAnime(id));
  if (!res.ok || !res.data) return { title: "Anime" };
  const a = res.data;
  return {
    title: a.title,
    description: a.description ? truncate(a.description, 160) : undefined,
    openGraph: {
      title: a.title,
      description: a.description ? truncate(a.description, 160) : undefined,
      images: a.poster ? [a.poster] : undefined,
    },
  };
}

export default async function AnimePage({ params }: Params) {
  const { id } = await params;

  const seasonsP = safe(() => getAnimeSeasons(id));
  const artP = getAnimeArt(id);
  const [detailRes, epRes, artRes] = await Promise.all([
    safe(() => getAnime(id)),
    safe(() => getEpisodes(id)),
    withTimeout(artP, 1_200, "art"),
  ]);

  if (!detailRes.ok || !detailRes.data) notFound();
  const a = detailRes.data;
  const episodes = epRes.ok ? epRes.data.episodes : [];
  const firstEpisode = episodes[0] ?? null;
  const art = artRes.ok && artRes.data ? artRes.data : null;

  const airing = isAiringStatus(a.status);

  const year = yearFromAired(a.aired);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TVSeries",
    name: a.title,
    description: a.description ?? undefined,
    image: a.poster ?? undefined,
    datePublished: year ?? undefined,
  };

  const backgroundSrc = a.cover ?? a.poster ?? null;

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }}
      />

      <DetailBackdrop src={backgroundSrc} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <HeroSection anime={a} animeId={id} firstEpisode={firstEpisode} />
        <DetailsInfo
          anime={a}
          staff={art?.staff}
          company={art?.company}
          nextEpisode={
            airing ? (
              <Suspense fallback={<NextEpisodeSkeleton />}>
                <NextEpisodeSection animeId={id} />
              </Suspense>
            ) : null
          }
        />
      </div>

      <div className="section-stack mt-[var(--space-section)]">
        <Suspense fallback={null}>
          <WatchOrderSection seasonsP={seasonsP} />
        </Suspense>

        {episodes.length > 0 && <EpisodeExplorer animeId={id} episodes={episodes} />}

        <Suspense fallback={null}>
          <DetailExtras artP={artP} />
        </Suspense>

        <Suspense fallback={<DiscoverySkeleton />}>
          <ExploreSections anime={a} animeId={id} />
        </Suspense>
      </div>
    </div>
  );
}

async function WatchOrderSection({ seasonsP }: { seasonsP: Promise<Result<SeasonModel[] | null>> }) {
  const res = await seasonsP;
  const seasons = res.ok ? res.data?.filter(Boolean) ?? [] : [];
  return seasons.length > 1 ? <WatchOrder items={seasons} /> : null;
}

async function DetailExtras({ artP }: { artP: Promise<AnimeArtBundle | null> }) {
  const artRes = await safe(() => artP);
  const art = artRes.ok ? artRes.data : null;
  return (
    <>
      {art && art.characters.length > 0 && (
        <CharacterCarousel characters={art.characters} charactersTotal={art.charactersTotal} />
      )}
      {art && art.voiceActors.length > 0 && <VoiceActorRail voiceActors={art.voiceActors} />}
    </>
  );
}

function NextEpisodeSkeleton() {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-sm border border-frost/25 bg-frost-soft/50 px-3 py-2.5">
      <Skeleton className="mt-0.5 size-3.5 shrink-0 rounded-sm" />
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
  );
}

function DiscoverySkeleton() {
  return (
    <>
      {["Trending", "Ongoing"].map((label) => (
        <section key={label}>
          <div className="mb-4 flex flex-col gap-1.5">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-6 w-40" />
          </div>
          <div className="flex gap-4 overflow-hidden pt-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[2/3] w-44 shrink-0 rounded-[0.5rem] bg-surface-2 shimmer-loop ring-1 ring-line sm:w-52 md:w-56"
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
