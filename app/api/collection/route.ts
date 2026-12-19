import { NextResponse } from "next/server";
import { getHome, safe } from "@/lib/api";
import { HOME_COLLECTION_KEYS, homeBucket } from "@/lib/discovery/collections";
import type { AnimeCardModel } from "@/lib/providers/types";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key")?.trim() ?? "";
  if (!HOME_COLLECTION_KEYS.has(key)) {
    return NextResponse.json({ results: [] }, { status: 400 });
  }

  const res = await safe(() => getHome());
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 502 });

  const bucket = homeBucket(res.data, key) as AnimeCardModel[];

  return NextResponse.json(
    { results: bucket, currentPage: 1, totalPages: 1, hasNextPage: false },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
