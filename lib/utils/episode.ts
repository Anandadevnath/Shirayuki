const TRAILING_NUMBER = /(\d+(?:\.\d+)?)$/;

export const episodeNumberOf = (episodeId: string): number =>
  Number(episodeId.match(TRAILING_NUMBER)?.[1] ?? 1);

export function canonicalEpisodeId(animeId: string, episodeId: string, episodeNumber?: number): string {
  if (episodeId.startsWith(`${animeId}~`)) return episodeId;
  const n = episodeNumber && episodeNumber > 0 ? episodeNumber : episodeId.match(TRAILING_NUMBER)?.[1];
  return n ? `${animeId}~${n}` : episodeId;
}
