import { NextResponse } from "next/server";
import { getHome, safe } from "@/lib/api";
import type { AnimeCardModel } from "@/lib/providers/types";
import type { SearchIndexEntry } from "@/lib/search";

export async function GET() {
  const res = await safe(getHome);
  if (!res.ok) return NextResponse.json({ results: [] });

  const seen = new Set<string>();
  const out: SearchIndexEntry[] = [];

  const push = (a: AnimeCardModel | null | undefined) => {
    if (!a || !a.id || seen.has(a.id)) return;
    seen.add(a.id);
    out.push({
      id: a.id,
      title: a.title,
      jname: a.jname,
      poster: a.poster,
      type: a.type,
      episodes: a.episodes,
      score: a.score ?? null,
    });
  };

  const h = res.data;
  h.spotlight.forEach(push);
  h.trending.forEach(push);
  h.topAiring.forEach(push);
  h.mostPopular.forEach(push);
  h.newReleases.forEach(push);
  h.completed.forEach(push);

  return NextResponse.json(
    { results: out },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
