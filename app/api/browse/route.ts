import { NextResponse } from "next/server";
import { getCategory, getGenre, safe } from "@/lib/api";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const category = params.get("category")?.trim() ?? "";
  const genre = params.get("genre")?.trim() ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const selector = category || genre;
  if (!selector) return NextResponse.json({ results: [] }, { status: 400 });

  const res = await safe(() =>
    category ? getCategory(category, page) : getGenre(genre, page),
  );
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: 502 });

  return NextResponse.json(res.data, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
