import { z } from "zod";

const num = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform((v) => (v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v)));
const str = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform((v) => (v == null ? v : String(v)));

export const rawCard = z
  .object({
    id: str,
    title: str,
    jname: str,
    poster: str,
    banner: str,
    type: str,
    duration: str,
    rank: num,
    quality: str,
    description: str,
    releaseDate: str,
    episodeNumber: num,
    episodes: z
      .object({ total: num, sub: num, dub: num })
      .partial()
      .nullable()
      .optional(),
    url: str,
  })
  .passthrough();

export const homeData = z
  .object({
    spotlight: z.array(rawCard).default([]),
    trending: z.array(rawCard).default([]),
    featured: z.record(z.string(), z.array(rawCard)).default({}),
    topViewed: z.record(z.string(), z.array(rawCard)).default({}),
    sections: z.record(z.string(), z.array(rawCard)).default({}),
  })
  .passthrough();

export const detailData = z
  .object({
    id: str,
    slug: str,
    title: str,
    jname: str,
    alias: str,
    poster: str,
    description: str,
    type: str,
    rating: num,
    quality: str,
    episodes: z
      .object({ total: num, sub: num, dub: num })
      .partial()
      .nullable()
      .optional(),
    genres: z.array(z.string()).default([]),
    studios: z.array(z.string()).default([]),
    producers: z.array(z.string()).default([]),
    premiered: str,
    aired: str,
    status: str,
    duration: str,
    malScore: num,
    relations: z.array(rawCard).default([]),
  })
  .passthrough();
export type DetailData = z.infer<typeof detailData>;

export const episodesData = z
  .object({
    id: str,
    slug: str,
    title: str,
    totalEpisodes: z.number().default(0),
    episodes: z
      .array(
        z
          .object({
            episode: z.number(),
            episodeId: str,
            title: str,
            url: str,
          })
          .passthrough(),
      )
      .default([]),
  })
  .passthrough();

const rawServer = z
  .object({ name: str, serverId: str, category: str, embed: str, hash: str })
  .passthrough();

export const serversData = z
  .object({
    episodeId: str,
    episode: num,
    servers: z
      .object({ sub: z.array(rawServer).default([]), dub: z.array(rawServer).default([]) })
      .partial(),
  })
  .passthrough();

const rawTrack = z
  .object({
    file: str,
    label: str,
    kind: str,
    default: z.boolean().optional(),
  })
  .passthrough();

const rawSource = z
  .object({
    url: str,
    type: str,
    quality: str,
    proxyM3u8: str,
    embeddedUrl: str,
  })
  .passthrough();

export const sourcesData = z
  .object({
    episodeId: str,
    category: str,
    server: str,
    embed: str,
    streamResolved: z.boolean().optional(),
    reason: str,
    note: str,
    link: str,
    referer: str,
    provider: str,
    switched: z.boolean().optional(),
    tracks: z.array(rawTrack).default([]),
    intro: z.object({ start: z.number(), end: z.number() }).nullable().optional(),
    outro: z.object({ start: z.number(), end: z.number() }).nullable().optional(),
    sources: z.array(rawSource).default([]),
  })
  .passthrough();
export type SourcesData = z.infer<typeof sourcesData>;

const paginationData = z
  .object({
    currentPage: z.number().default(1),
    totalPages: z.number().default(1),
    hasNextPage: z.boolean().default(false),
  })
  .partial();

export const listData = z
  .object({
    heading: str,
    pagination: paginationData.optional(),
    results: z.array(rawCard).default([]),
  })
  .passthrough();

export const suggestionData = z
  .object({
    query: str,
    suggestions: z.array(rawCard).default([]),
  })
  .passthrough();

const scheduleItem = z
  .object({
    id: str,
    title: str,
    jname: str,
    poster: str,
    type: str,
    status: str,
    aired: str,
    premiereDate: str,
    weekday: str,
    airTime: str,
    episodeNumber: str,
    isUpcoming: z.boolean().optional(),
  })
  .passthrough();

export const scheduleData = z
  .object({
    source: str,
    updatedAt: str,
    counted: z
      .object({ airing: z.number(), upcoming: z.number(), premieres: z.number(), tbd: z.number() })
      .partial(),
    week: z
      .array(z.object({ day: str, items: z.array(scheduleItem).default([]) }).passthrough())
      .default([]),
    airing: z.array(scheduleItem).default([]),
    upcoming: z.array(scheduleItem).default([]),
  })
  .passthrough();
export type ScheduleData = z.infer<typeof scheduleData>;

export const envelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ success: z.boolean().optional(), data });

const seasonData = z
  .object({
    id: str,
    title: str,
    jname: str,
    poster: str,
    type: str,
    episodes: z.object({ total: num, sub: num, dub: num }).partial().nullable().optional(),
    year: str,
    isCurrent: z.boolean().optional(),
    isMovie: z.boolean().optional(),
    season: num,
    part: num,
    order: num,
  })
  .passthrough();
export type SeasonData = z.infer<typeof seasonData>;

export const seasonsData = z
  .object({
    source: str,
    keyword: str,
    base: str,
    total: z.number().default(0),
    seasons: z.array(seasonData).default([]),
  })
  .passthrough();

const artItemData = z.object({ id: str, slug: str, poster: str, title: str }).passthrough();

const voiceActorData = z
  .object({ id: str, slug: str, name: str, poster: str, language: str, url: str })
  .passthrough();

const characterItemData = z
  .object({
    id: str,
    slug: str,
    name: str,
    poster: str,
    role: str,
    url: str,
    voiceActor: voiceActorData.nullable().optional(),
  })
  .passthrough();

const animeArtSummary = z
  .object({ id: str, slug: str, title: str, jname: str, poster: str, description: str })
  .passthrough();

const staffCreditData = z
  .object({ name: str, slug: str, kind: str, url: str })
  .passthrough();

export const artData = z
  .object({
    source: str,
    anime: animeArtSummary,
    art: z.array(artItemData).default([]),
    characters: z.array(characterItemData).default([]),
    charactersTotal: z.number().default(0),
    artists: z.array(staffCreditData).default([]),
    company: staffCreditData.nullable().optional(),
  })
  .passthrough();
export type ArtData = z.infer<typeof artData>;
export type CharacterItemData = z.infer<typeof characterItemData>;
export type StaffCreditData = z.infer<typeof staffCreditData>;

export const recommendationsData = z
  .object({ recommendations: z.array(rawCard).default([]) })
  .passthrough();

export const idsData = z.object({ malId: num, anilistId: num, imdbId: str }).passthrough();
