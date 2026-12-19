import type { NextRequest } from "next/server";
import { fetchGuarded, sanitizeReferer } from "@/lib/api/proxy-guard";
import {
  MAX_SUBTITLE_BYTES,
  readTextWithinLimit,
  withinDeclaredSize,
} from "@/lib/api/bounded-body";
import {
  checkRateLimit,
  clientKey,
  DEFAULT_SUBTITLE_LIMIT,
} from "@/lib/api/rate-limit";

export const runtime = "nodejs";

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(clientKey(req, "subtitle"), DEFAULT_SUBTITLE_LIMIT);
  if (!rl.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(rl.retryAfterSeconds) },
    });
  }

  const url = new URL(req.url);
  const target = url.searchParams.get("url");
  const referer = sanitizeReferer(url.searchParams.get("referer")) ?? "";

  const headers: Record<string, string> = {
    "User-Agent": "Mozilla/5.0",
    Accept: "text/vtt,*/*",
  };
  if (referer) {
    headers.Referer = referer;
    headers.Origin = new URL(referer).origin;
  }

  const fetched = await fetchGuarded(target, headers);
  if (!fetched.ok) {
    return new Response(
      fetched.status === 400 ? "Bad url" : "Upstream failed",
      { status: fetched.status },
    );
  }
  const { res } = fetched;

  if (!res.ok) return new Response(`Upstream ${res.status}`, { status: res.status });

  if (!withinDeclaredSize(res.headers.get("content-length"), MAX_SUBTITLE_BYTES)) {
    res.body?.cancel().catch(() => {});
    return new Response("Subtitle too large", { status: 413 });
  }
  const bounded = await readTextWithinLimit(res.body, MAX_SUBTITLE_BYTES);
  if (!bounded.ok) {
    return new Response(
      bounded.reason === "too_large" ? "Subtitle too large" : "Upstream read failed",
      { status: bounded.reason === "too_large" ? 413 : 502 },
    );
  }
  const body = bounded.text.startsWith("WEBVTT") ? bounded.text : `WEBVTT\n\n${bounded.text}`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/vtt; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
