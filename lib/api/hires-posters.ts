import { getExternalIds, safe, withTimeout } from "@/lib/api";
import { largeCovers } from "@/lib/covers";
import type { AnimeCardModel } from "@/lib/providers/types";

const QUERY = "query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:ANIME){id coverImage{extraLarge}}}}";

export async function withLargePosters(items: AnimeCardModel[]): Promise<AnimeCardModel[]> {
  const ids = await Promise.all(
    items.map(async (a) => {
      const res = await withTimeout(getExternalIds(a.id), 2_500, "ids");
      return res.ok ? res.data.anilistId : null;
    }),
  );
  const wanted = ids.filter((id): id is number => !!id);
  if (!wanted.length) return items;

  const res = await safe(async () => {
    const upstream = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { ids: wanted } }),
      signal: AbortSignal.timeout(4_000),
      next: { revalidate: 86_400 },
    });
    if (!upstream.ok) throw new Error(`anilist ${upstream.status}`);
    return largeCovers(await upstream.json());
  });
  if (!res.ok) return items;

  return items.map((a, i) => {
    const id = ids[i];
    const poster = id ? res.data.get(id) : undefined;
    return poster ? { ...a, poster } : a;
  });
}
