import { withLargePosters } from "@/lib/api/hires-posters";
import { getCategory, getHome, getSchedule, withTimeout } from "@/lib/api";
import type { AnimeCardModel, Paginated, Result } from "@/lib/providers/types";
import type { HomeModel, ScheduleModel } from "@/lib/providers/types";
import { Flame, CalendarClock } from "lucide-react";
import { Spotlight } from "@/components/home/Spotlight";
import { ContinueWatching } from "@/components/home/ContinueWatching";
import { Stagger } from "@/components/motion/Stagger";
import { Trending } from "@/components/home/Trending";
import { LatestEpisodes } from "@/components/home/LatestEpisodes";
import { GenreExplorer } from "@/components/home/GenreExplorer";
import { FeaturedPick } from "@/components/home/FeaturedPick";
import { QuickLists } from "@/components/home/QuickLists";
import { DiscoverColumns } from "@/components/home/DiscoverColumns";
import { DiscoverShelf } from "@/components/home/DiscoverShelf";
import { Top10Tabs } from "@/components/home/Top10Tabs";
import { ReleaseSchedule } from "@/components/home/ReleaseSchedule";
import { ErrorState } from "@/components/common/States";
import HomeSkeleton from "./loading";
import { Suspense } from "react";

export const revalidate = 60;

const RANKINGS = [
  ["Top Airing", "top-airing"],
  ["Most Popular", "most-popular"],
  ["Most Favorite", "most-favorite"],
  ["Top Rated", "top-rated"],
  ["Overrated", "overrated"],
  ["Underrated", "underrated"],
  ["Classics", "classics"],
  ["Most Watched", "most-watched"],
  ["Worst Rated", "worst-rated"],
] as const;

const loadRankings = () =>
  Promise.all(
    RANKINGS.map(async ([title, slug]) => {
      const res = await withTimeout(getCategory(slug), 12_000, slug);
      return { title, href: `/category/${slug}`, items: res.ok ? res.data.results : [] };
    }),
  );

async function loadColumns(home: HomeModel, [topAiring, mostPopular, mostFavorite]: Awaited<ReturnType<typeof loadRankings>>) {
  const lists = [
    topAiring?.items.length ? topAiring.items : home.topAiring,
    mostPopular?.items.length ? mostPopular.items : home.mostPopular,
    mostFavorite?.items.length ? mostFavorite.items : home.mostFavorite,
    home.newReleases,
  ];
  const top = lists.map((l) => l.slice(0, 5));
  const sharp = new Map((await withLargePosters(top.flat())).map((s) => [s.id, s]));
  const [a = [], b = [], c = [], d = []] = top.map((l) => l.map((s) => sharp.get(s.id) ?? s));
  return { topAiring: a, mostPopular: b, mostFavorite: c, newReleases: d };
}

export default function HomePage() {
  const homePromise = withTimeout(getHome(), 20_000, "home");
  const schedulePromise = withTimeout(getSchedule(), 16_000, "schedule");

  const rankingsPromise = loadRankings();
  const columnsPromise = Promise.all([homePromise, rankingsPromise]).then(([r, rankings]) =>
    r.ok
      ? loadColumns(r.data, rankings)
      : { topAiring: [], mostPopular: [], mostFavorite: [], newReleases: [] },
  );
  const latestPromise = homePromise.then((r) => (r.ok ? withLargePosters(r.data.latestEpisodes) : []));
  const completedPromise = withTimeout(getCategory("latest-completed"), 12_000, "latest-completed");

  return (
    <div>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeBoard
          homePromise={homePromise}
          schedulePromise={schedulePromise}
          rankingsPromise={rankingsPromise}
          completedPromise={completedPromise}
          latestPromise={latestPromise}
          columnsPromise={columnsPromise}
        />
      </Suspense>
    </div>
  );
}

async function HomeBoard({
  homePromise,
  schedulePromise,
  rankingsPromise,
  completedPromise,
  latestPromise,
  columnsPromise,
}: {
  homePromise: Promise<Result<HomeModel>>;
  schedulePromise: Promise<Result<ScheduleModel>>;
  rankingsPromise: ReturnType<typeof loadRankings>;
  completedPromise: Promise<Result<Paginated<AnimeCardModel>>>;
  latestPromise: Promise<AnimeCardModel[]>;
  columnsPromise: ReturnType<typeof loadColumns>;
}) {
  const [res, scheduleRes, [, , , topRated, overrated, ...moreRankings], completedRes, latest, columns] = await Promise.all([
    homePromise,
    schedulePromise,
    rankingsPromise,
    completedPromise,
    latestPromise,
    columnsPromise,
  ]);

  if (!res.ok) {
    return (
      <div>
        <ErrorState retryHref="/" />
      </div>
    );
  }

  const home = res.data;
  const completed = (completedRes.ok ? completedRes.data.results : home.completed).slice(0, 15);

  const lcpPoster = home.spotlight[0]?.poster ?? null;

  return (
    <div style={{ marginTop: "calc(-1 * var(--space-page-y))" }}>
      {lcpPoster && (
        <link
          rel="preload"
          as="image"
          href={lcpPoster}
          fetchPriority="high"
        />
      )}
      <h1 className="sr-only">Watch anime on Sode no Shirayuki</h1>

      {home.spotlight.length > 0 && <Spotlight items={home.spotlight} />}

      <div className="section-stack relative z-10">
          <Stagger variant="right" items=".overflow-x-auto > div > *">
            <Trending
              items={home.trending}
              title="Trending"
              icon={<Flame className="size-5 fill-frost/25" />}
              ariaLabelPrefix="Trending"
              id="trending-heading"
              offsetClassName="-mt-48"
            />
          </Stagger>

          <ContinueWatching />

          <LatestEpisodes items={latest} />

          <Stagger variant="wave" items="li">
            <GenreExplorer
              genres={home.genres}
              posters={[...home.trending, ...home.topAiring, ...home.mostPopular]}
            />
          </Stagger>

          <DiscoverShelf
            lists={[
              topRated,
              overrated,
              ...moreRankings,
            ].map((l) => ({ ...l, items: l.items.slice(0, 6) }))}
          />

          <DiscoverColumns {...columns} />

          {home.spotlight.length > 1 && <FeaturedPick items={home.spotlight.slice(1)} />}

          {scheduleRes.ok && <ReleaseSchedule data={scheduleRes.data} />}

          <div className="grid grid-cols-1 gap-x-6 gap-y-[var(--space-section)] lg:grid-cols-[minmax(0,1fr)_clamp(300px,24vw,340px)]">
            <Stagger variant="rise" items=".gap-y-6 > *">
              <QuickLists completed={completed} />
            </Stagger>

            <Stagger variant="side" items=".tab-swap > *">
              <Top10Tabs buckets={home.top10} />
            </Stagger>
          </div>

          <Stagger variant="flip" items=".gap-y-7 > *">
            <Trending
              items={home.upcoming}
              title="Top Upcoming"
              icon={<CalendarClock className="size-5 text-frost/70" />}
              ariaLabelPrefix="Upcoming"
              id="upcoming-heading"
              offsetClassName="mt-0"
              layout="grid"
              gridVisibleRows={2}
            />
          </Stagger>
        </div>
    </div>
  );
}
