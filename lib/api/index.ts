import { cache } from "react";
import * as hybrid from "../providers/hybrid";

export type * from "../providers/types";

export { safe, withTimeout } from "./concurrency";

export const getHome = cache(hybrid.getHome);
export const getGenres = cache(hybrid.getGenres);
export const getAnime = cache(hybrid.getAnime);
export const getEpisodes = cache(hybrid.getEpisodes);
export const search = cache(hybrid.search);
export const getGenre = cache(hybrid.getGenre);
export const getCategory = cache(hybrid.getCategory);
export const getAZ = cache(hybrid.getAZ);
export const getSchedule = cache(hybrid.getSchedule);
export const suggest = cache(hybrid.suggest);
export const getServers = cache(hybrid.getServers);
export const getSources = cache(hybrid.getSources);
export const getAnimeSeasons = cache(hybrid.getAnimeSeasons);
export const getAnimeArt = cache(hybrid.getAnimeArt);

export const getRecommendations = cache(hybrid.getRecommendations);
export const getExternalIds = cache(hybrid.getExternalIds);
