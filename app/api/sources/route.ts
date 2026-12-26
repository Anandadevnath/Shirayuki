import type { NextRequest } from "next/server";
import { getSources, safe } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const episodeId = searchParams.get("episodeId") ?? "";
  const server = searchParams.get("server") ?? "";
  const category = searchParams.get("category") ?? "sub";

  if (!episodeId || !server) {
    return Response.json({ ok: false, error: "missing params" }, { status: 400 });
  }

  const res = await safe(() => getSources(episodeId, server, category));
  if (!res.ok || !res.data || res.data.switched) {
    return Response.json(
      { ok: false, error: res.ok ? "no source" : res.error },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(
    { ok: true, source: res.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
