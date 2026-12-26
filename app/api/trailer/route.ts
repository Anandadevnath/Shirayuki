import { NextResponse } from "next/server";
import { getExternalIds, safe } from "@/lib/api";
import { checkRateLimit, clientKey } from "@/lib/api/rate-limit";
import { youtubeTrailerId } from "@/lib/trailer";

const QUERY = "query($id:Int){Media(id:$id,type:ANIME){trailer{id site}}}";

export async function GET(request: Request) {
  const limit = await checkRateLimit(clientKey(request, "trailer"), { limit: 60, windowSeconds: 60 });
  if (!limit.allowed) {
    return NextResponse.json(
      { youtubeId: null },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[\w~-]{1,200}$/.test(id)) return NextResponse.json({ youtubeId: null }, { status: 400 });

  const res = await safe(async () => {
    const { anilistId } = await getExternalIds(id);
    if (!anilistId) return null;
    const upstream = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { id: anilistId } }),
      signal: AbortSignal.timeout(5_000),
      next: { revalidate: 86_400 },
    });
    if (!upstream.ok) throw new Error(`anilist ${upstream.status}`);
    return youtubeTrailerId(await upstream.json());
  });

  if (!res.ok) return NextResponse.json({ youtubeId: null }, { status: 502 });
  return NextResponse.json(
    { youtubeId: res.data },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=86400" } },
  );
}
