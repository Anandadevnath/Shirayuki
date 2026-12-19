import { cache } from "react";
import * as hianime from "../providers/hianime";
import * as hybrid from "../providers/hybrid";

export type * from "../providers/types";

export { safe, withTimeout } from "./concurrency";

export const getHome = cache(hianime.getHome);
export const getGenres = cache(hianime.getGenres);
export const getAnime = cache(hianime.getAnime);
export const getEpisodes = cache(hianime.getEpisodes);
export const search = cache(hianime.search);
export const getGenre = cache(hianime.getGenre);
export const getCategory = cache(hianime.getCategory);
export const getAZ = cache(hianime.getAZ);
export const getSchedule = cache(hianime.getSchedule);
export const suggest = cache(hianime.suggest);
export const getServers = cache(hianime.getServers);
export const getSources = cache(hybrid.getSources);
export const findAlternates = cache(hybrid.findAlternates);
export const altServers = hybrid.altServers;
export const getAnimeSeasons = cache(hianime.getAnimeSeasons);
export const getAnimeArt = cache(hianime.getAnimeArt);

