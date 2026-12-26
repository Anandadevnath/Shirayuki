import { apiFetch, V2 } from "./client";
import * as S from "./schemas";
import * as M from "./mappers";
import { fetchGuarded } from "../../api/proxy-guard";
import type {
  AnimeDetail,
  EpisodesModel,
  HomeModel,
  Paginated,
  AnimeCardModel,
  ScheduleModel,
  ServerCategory,
  ServersModel,
  SourcesModel,
  SeasonModel,
  AnimeArtBundle,
  ExternalIds,
} from "../types";

const HOME_REVALIDATE = 900;
const LIST_REVALIDATE = 900;
const DETAIL_REVALIDATE = 3600;
const SCHEDULE_REVALIDATE = 1800;

const GENRES: { name: string; slug: string }[] = [
  ["Action", "action"],
  ["Action & Adventure", "action-adventure"],
  ["Adventure", "adventure"],
  ["Animation", "animation"],
  ["Anthropomorphic", "anthropomorphic"],
  ["Avant Garde", "avant-garde"],
  ["Award Winning", "award-winning"],
  ["Boys Love", "boys-love"],
  ["Cars", "cars"],
  ["CGDCT", "cgdct"],
  ["Childcare", "childcare"],
  ["Combat Sports", "combat-sports"],
  ["Comedy", "comedy"],
  ["Crossdressing", "crossdressing"],
  ["Delinquents", "delinquents"],
  ["Dementia", "dementia"],
  ["Demons", "demons"],
  ["Detective", "detective"],
  ["Drama", "drama"],
  ["Ecchi", "ecchi"],
  ["Educational", "educational"],
  ["Erotica", "erotica"],
  ["Fantasy", "fantasy"],
  ["Gag Humor", "gag-humor"],
  ["Game", "game"],
  ["Girls Love", "girls-love"],
  ["Gore", "gore"],
  ["Gourmet", "gourmet"],
  ["Harem", "harem"],
  ["Hentai", "hentai"],
  ["High Stakes Game", "high-stakes-game"],
  ["Historical", "historical"],
  ["Horror", "horror"],
  ["Idols (Female)", "idols-female"],
  ["Idols (Male)", "idols-male"],
  ["Isekai", "isekai"],
  ["Iyashikei", "iyashikei"],
  ["Josei", "josei"],
  ["Kids", "kids"],
  ["Love Polygon", "love-polygon"],
  ["Love Status Quo", "love-status-quo"],
  ["Magic", "magic"],
  ["Magical Sex Shift", "magical-sex-shift"],
  ["Mahou Shoujo", "mahou-shoujo"],
  ["Martial Arts", "martial-arts"],
  ["Mecha", "mecha"],
  ["Medical", "medical"],
  ["Military", "military"],
  ["Music", "music"],
  ["Mystery", "mystery"],
  ["Mythology", "mythology"],
  ["Organized Crime", "organized-crime"],
  ["Otaku Culture", "otaku-culture"],
  ["Parody", "parody"],
  ["Performing Arts", "performing-arts"],
  ["Pets", "pets"],
  ["Police", "police"],
  ["Psychological", "psychological"],
  ["Racing", "racing"],
  ["Reincarnation", "reincarnation"],
  ["Reverse Harem", "reverse-harem"],
  ["Romance", "romance"],
  ["Samurai", "samurai"],
  ["School", "school"],
  ["Sci-Fi", "sci-fi"],
  ["Sci-Fi & Fantasy", "sci-fi-fantasy"],
  ["Seinen", "seinen"],
  ["Shoujo", "shoujo"],
  ["Shoujo Ai", "shoujo-ai"],
  ["Shounen", "shounen"],
  ["Shounen Ai", "shounen-ai"],
  ["Showbiz", "showbiz"],
  ["Slice of Life", "slice-of-life"],
  ["Space", "space"],
  ["Sports", "sports"],
  ["Strategy Game", "strategy-game"],
  ["Supernatural", "supernatural"],
  ["Super Power", "super-power"],
  ["Survival", "survival"],
  ["Suspense", "suspense"],
  ["Team Sports", "team-sports"],
  ["Thriller", "thriller"],
  ["Time Travel", "time-travel"],
  ["Urban Fantasy", "urban-fantasy"],
  ["Vampire", "vampire"],
  ["Video Game", "video-game"],
  ["Villainess", "villainess"],
  ["Visual Arts", "visual-arts"],
  ["Workplace", "workplace"],
].map(([name, slug]) => ({ name, slug }));

export async function getHome(): Promise<HomeModel> {
  const { data } = await apiFetch(
    V2,
    S.envelope(S.homeData),
    { revalidate: HOME_REVALIDATE, tags: ["home"] },
  );
  const featured = data.featured ?? {};
  const sections = data.sections ?? {};
  const topViewed = data.topViewed ?? {};
  const feature = (name: string) => featured[name] ?? [];
  const section = (name: string) => sections[name] ?? [];

  const day = topViewed.day ?? [];
  const week = topViewed.week ?? [];
  const month = topViewed.month ?? [];
  const top = (...lists: (typeof data.trending)[]) =>
    lists
      .flat()
      .filter((r, i, all) => all.findIndex((x) => x.id === r.id) === i)
      .slice(0, 10)
      .map(M.toCard);

  return {
    spotlight: data.spotlight.map(M.toSpotlight),
    trending: data.trending.map(M.toCard),
    topAiring: feature("Top Airing").map(M.toCard),
    mostPopular: feature("Most Popular").map(M.toCard),
    mostFavorite: feature("Most Favorite").map(M.toCard),
    latestEpisodes: section("Latest Episode").map(M.toCard),
    newReleases: section("New On HiAnime").map(M.toCard),
    completed: feature("Latest Completed").map(M.toCard),
    upcoming: section("Top Upcoming").map(M.toCard),
    top10: {
      day: top(day, week, month, data.trending),
      week: top(week, month, data.trending),
      month: top(month, week, data.trending),
    },
    genres: GENRES,
  };
}

export async function getGenres(): Promise<{ name: string; slug: string }[]> {
  return GENRES;
}

export async function getAnime(id: string): Promise<AnimeDetail | null> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}`,
    S.envelope(S.detailData),
    { revalidate: DETAIL_REVALIDATE, tags: [`anime:${id}`] },
  );
  if (M.isEmptyDetail(data)) return null;
  return M.toDetail(data);
}

export async function getEpisodes(id: string): Promise<EpisodesModel> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}/episodes`,
    S.envelope(S.episodesData),
    { revalidate: DETAIL_REVALIDATE, tags: [`anime:${id}`] },
  );
  return {
    animeId: data.id ?? id,
    totalEpisodes: data.totalEpisodes,
    episodes: data.episodes.map((e) => ({
      number: e.episode,
      title: e.title ?? null,
      episodeId: e.episodeId ?? `__ep-${e.episode}`,
      isFiller: false,
    })),
  };
}

async function getList(path: string, tag: string): Promise<Paginated<AnimeCardModel>> {
  const { data } = await apiFetch(path, S.envelope(S.listData), {
    revalidate: LIST_REVALIDATE,
    tags: [tag],
  });
  return {
    results: data.results.map(M.toCard),
    currentPage: data.pagination?.currentPage ?? 1,
    totalPages: data.pagination?.totalPages ?? 1,
    hasNextPage: data.pagination?.hasNextPage ?? false,
  };
}

export function search(q: string, page = 1) {
  return getList(`${V2}/search?q=${encodeURIComponent(q)}&page=${page}`, `search:${q}`);
}

export function getGenre(id: string, page = 1) {
  return getList(`${V2}/genre/${encodeURIComponent(id)}?page=${page}`, `genre:${id}`);
}

export function getCategory(id: string, page = 1) {
  return getList(`${V2}/browse/${encodeURIComponent(id)}?page=${page}`, `category:${id}`);
}

export function getAZ(letter: string, page = 1) {
  const path = letter === "all" ? "az-list" : `az-list/${letter.toLowerCase() === "other" ? "other" : letter.toUpperCase()}`;
  return getList(`${V2}/browse/${encodeURIComponent(path)}?page=${page}`, `az:${letter}`);
}

export async function getSchedule(): Promise<ScheduleModel> {
  const { data } = await apiFetch(`${V2}/schedule`, S.envelope(S.scheduleData), {
    revalidate: SCHEDULE_REVALIDATE,
    tags: ["schedule"],
  });
  return M.toSchedule(data);
}

export async function suggest(q: string): Promise<AnimeCardModel[]> {
  const { data } = await apiFetch(
    `${V2}/search/suggestion?q=${encodeURIComponent(q)}`,
    S.envelope(S.suggestionData),
    { revalidate: 300, tags: [`suggest:${q}`] },
  );
  return data.suggestions.map(M.toCard);
}

export async function getServers(episodeId: string): Promise<ServersModel> {
  const path = `${V2}/episode/servers?episodeId=${encodeURIComponent(episodeId)}`;
  const { data } = await apiFetch(path, S.envelope(S.serversData), { noStore: true });

  const map = (arr: { name?: string | null; serverId?: string | null }[], category: ServerCategory) =>
    arr.map((s) => ({ name: s.name ?? "Server", nameId: s.serverId ?? s.name ?? "", category }));
  return {
    animeId: episodeId,
    episode: data.episode ?? 1,
    sub: map(data.servers?.sub ?? [], "sub"),
    dub: map(data.servers?.dub ?? [], "dub"),
  };
}

export function toSourcesModel(
  data: S.SourcesData,
  server: string,
  category: string,
): SourcesModel | null {
  if (!data.link) return null;
  return {
    m3u8: data.link,
    referer: data.referer ?? null,
    server: data.server ?? server,
    category: data.category ?? category,
    switched: data.switched ?? false,
    tracks: data.tracks
      .filter((t): t is typeof t & { file: string } => !!t.file)
      .map((t) => ({
        file: t.file,
        label: t.label ?? "Subtitle",
        default: t.default ?? false,
      })),
    intro: data.intro ?? null,
    outro: data.outro ?? null,
  };
}

async function refused(src: SourcesModel): Promise<boolean> {
  const headers: Record<string, string> = { Accept: "*/*", Range: "bytes=0-0" };
  if (src.referer) {
    headers.Referer = src.referer;
    try {
      headers.Origin = new URL(src.referer).origin;
    } catch {}
  }
  const r = await fetchGuarded(src.m3u8, headers, 5_000);
  if (!r.ok) return r.status === 403;
  r.res.body?.cancel().catch(() => {});
  return r.res.status === 403;
}

export async function getSources(
  episodeId: string,
  server: string,
  category: string,
): Promise<SourcesModel | null> {
  const path = `${V2}/episode/sources?episodeId=${encodeURIComponent(
    episodeId,
  )}&server=${encodeURIComponent(server)}&category=${encodeURIComponent(category)}`;
  const { data } = await apiFetch(path, S.envelope(S.sourcesData), { noStore: true });
  const src = toSourcesModel(data, server, category);
  if (!src || !(await refused(src))) return src;
  const viaApi = data.sources[0]?.embeddedUrl;
  return viaApi ? { ...src, m3u8: viaApi, referer: null } : null;
}

export async function getAnimeSeasons(id: string): Promise<SeasonModel[] | null> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}/seasons`,
    S.envelope(S.seasonsData),
    { revalidate: DETAIL_REVALIDATE, tags: [`seasons:${id}`] },
  );
  return (data.seasons ?? []).map(M.toSeasonItem);
}

export async function getAnimeArt(id: string): Promise<AnimeArtBundle | null> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}/art`,
    S.envelope(S.artData),
    { revalidate: DETAIL_REVALIDATE, tags: [`art:${id}`] },
  );
  return M.toArtBundle(data);
}


export async function getRecommendations(id: string): Promise<AnimeCardModel[]> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}/recommendations`,
    S.envelope(S.recommendationsData),
    { revalidate: DETAIL_REVALIDATE, tags: [`anime:${id}`] },
  );
  return data.recommendations.map(M.toCard);
}

export async function getExternalIds(id: string): Promise<ExternalIds> {
  const { data } = await apiFetch(
    `${V2}/anime/${encodeURIComponent(id)}/ids`,
    S.envelope(S.idsData),
    { revalidate: DETAIL_REVALIDATE, tags: [`anime:${id}`] },
  );
  return { malId: data.malId, anilistId: data.anilistId, imdbId: data.imdbId ?? null };
}
