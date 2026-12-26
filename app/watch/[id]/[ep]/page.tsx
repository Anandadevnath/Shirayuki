import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Captions, Mic, ServerCog } from "lucide-react";
import {
  getAnime,
  getAnimeSeasons,
  getEpisodes,
  getServers,
  getSources,
  safe,
  withTimeout,
} from "@/lib/api";
import type { ServerModel } from "@/lib/providers/types";
import { ErrorState } from "@/components/common/States";
import { Skeleton } from "@/components/ui/Skeleton";
import CinematicInfo from "@/components/details/CinematicInfo";
import { EpisodeSidebar } from "@/components/details/EpisodeSidebar";
import { DetailBackdrop } from "@/components/details/DetailBackdrop";
import { FranchiseTimeline } from "@/components/details/FranchiseTimeline";
import { ExploreSections } from "@/components/details/ExploreSections";
import { PlayerLoader } from "@/components/player/PlayerLoader";
import { WatchStage } from "@/components/watch/WatchStage";
import { cn } from "@/lib/utils/cn";
import { canonicalEpisodeId, episodeNumberOf } from "@/lib/utils/episode";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string; ep: string }>;
  searchParams: Promise<{ cat?: string; server?: string }>;
};

const safeDecode = (seg: string): string => {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, ep } = await params;
  const episodeId = canonicalEpisodeId(id, safeDecode(ep));
  const [animeRes, epsRes] = await Promise.all([
    safe(() => getAnime(id)),
    safe(() => getEpisodes(id)),
  ]);
  const title = animeRes.ok && animeRes.data ? animeRes.data.title : "Watch";
  const num =
    (epsRes.ok && epsRes.data.episodes.find((e) => e.episodeId === episodeId)?.number) ||
    episodeNumberOf(episodeId);
  return { title: `${title} · EP ${num}`, robots: { index: false } };
}

export default async function WatchPage({ params, searchParams }: Props) {
  const { id, ep } = await params;
  const { cat, server } = await searchParams;
  const episodeId = canonicalEpisodeId(id, safeDecode(ep));
  const epNum = episodeNumberOf(episodeId);
  const requested = server && /^(auto$|[a-z]+:)/.test(server) && !server.startsWith("alt:") ? server : "auto";
  const wanted = cat === "dub" ? "dub" : "sub";

  void safe(() => getAnimeSeasons(id));
  const sourceOf = (c: "sub" | "dub") =>
    safe(async () => {
      const r = await withTimeout(getSources(episodeId, requested, c), 15_000, `sources:${requested}`);
      if (!r.ok) throw new Error(r.error);
      return r.data;
    });
  const sourceP = sourceOf(wanted);
  const [detailRes, epsRes, serversRes] = await Promise.all([
    safe(() => getAnime(id)),
    safe(() => getEpisodes(id)),
    safe(() => getServers(episodeId)),
  ]);

  if (!detailRes.ok || !detailRes.data) notFound();
  const anime = detailRes.data;
  const episodes = epsRes.ok ? epsRes.data.episodes : [];
  const displayEp = episodes.find((e) => e.episodeId === episodeId)?.number ?? epNum;
  const servers = serversRes.ok
    ? serversRes.data
    : { sub: [], dub: [], animeId: id, episode: epNum };

  const category: "sub" | "dub" = wanted === "dub" && servers.dub.length ? "dub" : "sub";
  const sourceRes = category === wanted ? await sourceP : await sourceOf(category);
  const sources = sourceRes.ok ? sourceRes.data : null;

  const pool: ServerModel[] = category === "dub" ? servers.dub : servers.sub;
  const preferred = pool.find((s) => s.nameId === requested) ?? pool[0] ?? null;
  const resolved = pool.find((s) => s.name === sources?.server) ?? null;
  const chosen = (sources?.switched ? resolved : null) ?? preferred;
  const failoverServers = pool.filter(
    (s) => s.nameId !== "auto" && s.nameId !== chosen?.nameId && s.nameId !== resolved?.nameId,
  );

  const currentIdx = episodes.findIndex((e) => e.episodeId === episodeId);
  const nextEp = currentIdx >= 0 ? episodes[currentIdx + 1] : undefined;
  const prevEp = currentIdx > 0 ? episodes[currentIdx - 1] : undefined;
  const nextHref = nextEp ? `/watch/${id}/${encodeURIComponent(nextEp.episodeId)}` : null;
  const prevHref = prevEp ? `/watch/${id}/${encodeURIComponent(prevEp.episodeId)}` : null;

  const playerSrc = sources
    ? `/api/stream?url=${encodeURIComponent(sources.m3u8)}${
        sources.referer ? `&referer=${encodeURIComponent(sources.referer)}` : ""
      }`
    : null;

  const swHref = (c: "sub" | "dub", s?: string) => {
    const newPool = c === "sub" ? servers.sub : servers.dub;
    const target = (s && newPool.find((x) => x.nameId === s)?.nameId) || newPool[0]?.nameId || "";
    return `/watch/${id}/${encodeURIComponent(episodeId)}?cat=${c}&server=${encodeURIComponent(target)}`;
  };

  const backgroundSrc = anime.cover ?? anime.poster ?? null;

  return (
    <>
      <DetailBackdrop src={backgroundSrc} />

      <WatchStage
        anime={{
          id,
          title: anime.title,
          poster: anime.poster,
          type: anime.type ?? null,
          totalEpisodes: episodes.length || null,
        }}
        prevHref={prevHref}
        nextHref={nextHref}
        skipAvailable={{ intro: Boolean(sources?.intro), outro: Boolean(sources?.outro) }}
        report={{ episodeId, episodeNumber: displayEp, server: chosen?.name ?? null, audio: category }}
        player={
        <div className="laser-frame glass watch-glass relative flex min-w-0 flex-col overflow-hidden rounded-md">
          <div className="relative">
            {playerSrc && sources ? (
              <PlayerLoader
                src={playerSrc}
                poster={anime.poster}
                tracks={sources.tracks.map((t) => ({ src: t.file, label: t.label, default: t.default }))}
                intro={sources.intro}
                outro={sources.outro}
                nextHref={nextHref}
                referer={sources.referer}
                failover={{
                  episodeId,
                  episodeNumber: displayEp,
                  category,
                  servers: failoverServers
                    .map((s) => ({ name: s.name, nameId: s.nameId })),
                }}
                meta={{
                  animeId: id,
                  title: anime.title,
                  poster: anime.poster,
                  episodeId,
                  episodeNumber: displayEp,
                  category,
                  server: chosen?.nameId ?? "",
                }}
              />
            ) : (
              <div className="aspect-video rounded-t-md">
                <ErrorState
                  message={
                    pool.length === 0
                      ? "No streaming server is available for this episode yet. Try another episode."
                      : "This server didn't return a playable source. Pick a different server below."
                  }
                  retryHref={`/watch/${id}/${encodeURIComponent(episodeId)}`}
                />
              </div>
            )}
          </div>
        </div>
        }
        metaContent={
        <>
          <div className="border-b border-white/10 bg-surface/40 px-5 py-4 backdrop-blur-sm sm:px-6">
            <h1 className="text-section text-snow">{anime.title}</h1>
            <p className="text-meta mt-0.5 text-muted">
              Episode {displayEp}
              {episodes[currentIdx]?.title &&
              !/^episode\s+\d+$/i.test(episodes[currentIdx].title.trim())
                ? ` · ${episodes[currentIdx]?.title}`
                : ""}
            </p>
          </div>

          <div className="space-y-3 bg-surface/30 px-5 py-4 backdrop-blur-sm sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-caption flex items-center gap-1.5 text-faint">
                <Captions className="size-3.5" /> Subtitles / Dub
              </span>
              <div className="flex gap-1.5">
                {servers.sub.length > 0 && (
                  <Link
                    href={swHref("sub", preferred?.nameId)}
                    className={cn(
                      "flex items-center gap-1 rounded-sm border px-3 py-1 text-xs transition-colors",
                      category === "sub"
                        ? "border-frost/60 bg-frost-soft font-semibold text-frost"
                        : "border-white/10 bg-base/40 text-muted hover:border-frost/40 hover:bg-base/60 hover:text-snow",
                    )}
                  >
                    <Captions className="size-3" /> SUB
                  </Link>
                )}
                {servers.dub.length > 0 && (
                  <Link
                    href={swHref("dub", preferred?.nameId)}
                    className={cn(
                      "flex items-center gap-1 rounded-sm border px-3 py-1 text-xs transition-colors",
                      category === "dub"
                        ? "border-frost/60 bg-frost-soft font-semibold text-frost"
                        : "border-white/10 bg-base/40 text-muted hover:border-frost/40 hover:bg-base/60 hover:text-snow",
                    )}
                  >
                    <Mic className="size-3" /> DUB
                  </Link>
                )}
              </div>
            </div>

            {pool.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-caption flex items-center gap-1.5 text-faint">
                  <ServerCog className="size-3.5" /> Server
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {pool.map((s) => (
                    <Link
                      key={s.nameId}
                      href={swHref(category, s.nameId)}
                      className={cn(
                        "rounded-sm border px-3 py-1 text-xs transition-colors",
                        s.nameId === chosen?.nameId
                          ? "border-frost/60 bg-frost-soft font-semibold text-frost"
                          : "border-white/10 bg-base/40 text-muted hover:border-frost/40 hover:bg-base/60 hover:text-snow",
                      )}
                    >
                      {s.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
        }
        sidebar={
        <EpisodeSidebar
          key="sidebar"
          animeId={id}
          episodes={episodes}
          currentEpisodeId={episodeId}
          category={category}
          subHref={servers.sub.length ? swHref("sub", preferred?.nameId) : null}
          dubHref={servers.dub.length ? swHref("dub", preferred?.nameId) : null}
        />
        }
      />

      <div className="section-stack mt-[var(--space-section)]">
        <CinematicInfo anime={anime} category={category} epNum={displayEp} />

        <Suspense fallback={<FranchiseRailSkeleton />}>
          <FranchiseRail animeId={id} />
        </Suspense>

        <Suspense fallback={null}>
          <ExploreSections anime={anime} animeId={id} />
        </Suspense>
      </div>
    </>
  );
}

async function FranchiseRail({ animeId }: { animeId: string }) {
  const res = await safe(() => getAnimeSeasons(animeId));
  const seasons = res.ok ? res.data?.filter(Boolean) ?? [] : [];
  if (seasons.length <= 1) return null;
  return <FranchiseTimeline items={seasons} currentId={animeId} linkBase="watch" />;
}

function FranchiseRailSkeleton() {
  return (
    <section>
      <div className="mb-4 flex flex-col gap-1.5">
        <Skeleton className="h-2.5 w-16 rounded" />
        <Skeleton className="h-6 w-36 rounded-md" />
      </div>
      <div className="flex gap-4 overflow-hidden pt-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[3/2] w-44 shrink-0 rounded-[0.5rem] bg-surface-2 shimmer-loop ring-1 ring-line sm:w-52 md:w-56"
          />
        ))}
      </div>
    </section>
  );
}
