export interface EpisodeCount {
  sub: number | null;
  dub: number | null;
}

export interface AnimeCardModel {
  id: string;
  title: string;
  jname: string | null;
  poster: string | null;
  banner?: string | null;
  type: string | null;
  episodes: EpisodeCount;
  score?: number | null;
  rank?: number | null;
  airingTime?: string | null;
  episodeNumber?: number | null;
}

export interface SpotlightModel extends AnimeCardModel {
  description: string | null;
  quality: string | null;
}

export interface GenreModel {
  name: string;
  slug: string;
}

export interface Top10Buckets {
  day: AnimeCardModel[];
  week: AnimeCardModel[];
  month: AnimeCardModel[];
}

export interface HomeModel {
  spotlight: SpotlightModel[];
  trending: AnimeCardModel[];
  topAiring: AnimeCardModel[];
  mostPopular: AnimeCardModel[];
  mostFavorite: AnimeCardModel[];
  latestEpisodes: AnimeCardModel[];
  newReleases: AnimeCardModel[];
  completed: AnimeCardModel[];
  upcoming: AnimeCardModel[];
  top10: Top10Buckets;
  genres: GenreModel[];
}

export interface AnimeDetail {
  id: string;
  title: string;
  jname: string | null;
  ename: string | null;
  description: string | null;
  poster: string | null;
  cover: string | null;
  type: string | null;
  status: string | null;
  year: number | null;
  season: string | null;
  score: number | null;
  rating: string | null;
  duration: number | null;
  aired: string | null;
  malScore: string | null;
  genres: string[];
  studios: string[];
  producers: string[];
  episodes: EpisodeCount;
  info: Record<string, unknown>;
  recommended: AnimeCardModel[];
  trending: AnimeCardModel[];
  seasons: SeasonModel[];
}

export interface SeasonModel {
  id: string;
  title: string;
  jname: string | null;
  poster: string | null;
  type: string | null;
  year: string | null;
  episodes: EpisodeCount;
  order: number | null;
  isCurrent: boolean;
  isMovie?: boolean;
  season: number | null;
  part: number | null;
}

export interface EpisodeModel {
  number: number;
  title: string | null;
  episodeId: string;
  isFiller?: boolean;
}

export interface EpisodesModel {
  animeId: string;
  totalEpisodes: number;
  episodes: EpisodeModel[];
}

export type ServerCategory = "sub" | "dub" | "hsub";

export interface ServerModel {
  name: string;
  nameId: string;
  category: ServerCategory;
}

export interface ServersModel {
  animeId: string;
  episode: number;
  sub: ServerModel[];
  dub: ServerModel[];
}

export interface SubtitleTrack {
  file: string;
  label: string;
  default: boolean;
}

export interface SkipRange {
  start: number;
  end: number;
}

export interface SourcesModel {
  m3u8: string;
  referer: string | null;
  server: string;
  category: string;
  switched: boolean;
  tracks: SubtitleTrack[];
  intro: SkipRange | null;
  outro: SkipRange | null;
}

export interface Paginated<T> {
  results: T[];
  currentPage: number;
  totalPages: number;
  hasNextPage: boolean;
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ScheduleItem {
  id: string;
  title: string;
  jname: string | null;
  poster: string | null;
  type: string | null;
  status: string | null;
  aired: string | null;
  premiereDate: string | null;
  weekday: string | null;
  airTime?: string | null;
  episodeNumber?: string | null;
  isUpcoming: boolean;
}

export interface ScheduleWeekday {
  day: string;
  items: ScheduleItem[];
}

export interface ScheduleModel {
  source: string | null;
  updatedAt: string | null;
  counted: {
    airing: number;
    upcoming: number;
    premieres: number;
    tbd: number;
  };
  week: ScheduleWeekday[];
  airing: ScheduleItem[];
  upcoming: ScheduleItem[];
}

export interface ArtItem {
  id: string;
  slug: string | null;
  poster: string | null;
  title: string | null;
}

export interface VoiceActorModel {
  id: string | null;
  slug: string | null;
  name: string | null;
  poster: string | null;
  language: string | null;
  url: string | null;
}

export interface VoiceActorProfileModel extends VoiceActorModel {
  characters: { id: string | null; name: string | null; role: string | null }[];
}

export interface CharacterModel {
  id: string | null;
  slug: string | null;
  name: string | null;
  poster: string | null;
  role: string | null;
  url: string | null;
  voiceActor: VoiceActorModel | null;
  voiceActors?: VoiceActorModel[];
}

export interface StaffCredit {
  name: string;
  slug: string | null;
  kind: "studio" | "producer";
  url: string | null;
}

export interface AnimeArtBundle {
  source: string | null;
  anime: {
    id: string | null;
    slug: string | null;
    title: string | null;
    jname: string | null;
    poster: string | null;
    description: string | null;
  };
  art: ArtItem[];
  characters: CharacterModel[];
  charactersTotal: number;
  voiceActors: VoiceActorProfileModel[];
  staff: StaffCredit[];
  company: StaffCredit | null;
}

export interface ExternalIds {
  malId: number | null;
  anilistId: number | null;
  imdbId: string | null;
}
