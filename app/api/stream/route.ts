import type { NextRequest } from "next/server";
import { fetchGuarded, sanitizeReferer } from "@/lib/api/proxy-guard";
import {
  MAX_PLAYLIST_BYTES,
  readTextWithinLimit,
  withinDeclaredSize,
} from "@/lib/api/bounded-body";
import {
  checkRateLimit,
  clientKey,
  DEFAULT_MANIFEST_LIMIT,
} from "@/lib/api/rate-limit";

const BACKEND_PROXY =
  process.env.API_BASE_URL && process.env.API_BASE_URL.replace(/\/$/, "") + "/api/v2/hianime/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function proxied(absUrl: string, referer: string, origin: string): string {
  const u = new URL("/api/stream", origin);
  u.searchParams.set("url", absUrl);
  if (referer) u.searchParams.set("referer", referer);
  return u.pathname + "?" + u.searchParams.toString();
}

function rewritePlaylist(
  text: string,
  playlistUrl: string,
  referer: string,
  origin: string,
): string {
  const base = new URL(playlistUrl);
  const resolve = (uri: string) => new URL(uri, base).toString();

  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      if (trimmed.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_m, uri) => {
          return `URI="${proxied(resolve(uri), referer, origin)}"`;
        });
      }
      return proxied(resolve(trimmed), referer, origin);
    })
    .join("\n");
}

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const target = searchParams.get("url");
  const referer = sanitizeReferer(searchParams.get("referer")) ?? "";

  const headers: Record<string, string> = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    Accept: "*/*",
  };
  if (referer) {
    headers.Referer = referer;
    headers.Origin = new URL(referer).origin;
  }
  const range = req.headers.get("range");
  if (range) headers.Range = range;

  const fetched = await fetchGuarded(target, headers);
  if (!fetched.ok) {
    return new Response(
      fetched.status === 400 ? "Bad url" : "Upstream fetch failed",
      { status: fetched.status },
    );
  }
  const { res } = fetched;
  const upstream = fetched.url;

  if (res.status === 403 && BACKEND_PROXY && target) {
    res.body?.cancel().catch(() => {});
    const via = new URL(BACKEND_PROXY);
    via.searchParams.set("url", target);
    if (referer) via.searchParams.set("ref", referer);
    return Response.redirect(via.toString(), 307);
  }

  if (!res.ok && res.status !== 206) {
    return new Response(`Upstream ${res.status}`, { status: res.status });
  }

  const ctype = res.headers.get("content-type") ?? "";
  const isPlaylist =
    upstream.pathname.endsWith(".m3u8") ||
    ctype.includes("mpegurl") ||
    ctype.includes("vnd.apple.mpegurl");

  if (isPlaylist) {
    const rl = await checkRateLimit(clientKey(req, "manifest"), DEFAULT_MANIFEST_LIMIT);
    if (!rl.allowed) {
      return new Response("Too many requests", {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      });
    }

    if (!withinDeclaredSize(res.headers.get("content-length"), MAX_PLAYLIST_BYTES)) {
      res.body?.cancel().catch(() => {});
      return new Response("Playlist too large", { status: 413 });
    }
    const bounded = await readTextWithinLimit(res.body, MAX_PLAYLIST_BYTES);
    if (!bounded.ok) {
      return new Response(
        bounded.reason === "too_large" ? "Playlist too large" : "Upstream read failed",
        { status: bounded.reason === "too_large" ? 413 : 502 },
      );
    }
    const rewritten = rewritePlaylist(bounded.text, upstream.toString(), referer, origin);
    return new Response(rewritten, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Cache-Control": referer
          ? "private, max-age=60, stale-while-revalidate=300"
          : "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  }

  const out = new Headers();
  const passthrough = ["content-type", "content-length", "content-range", "accept-ranges"];
  for (const h of passthrough) {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  }
  const outType = out.get("content-type") ?? "";
  if (!/^(video|audio)\/|^application\/(octet-stream|mp4|mp2t)\b/i.test(outType)) {
    out.set("content-type", "video/mp2t");
  }
  out.set("X-Content-Type-Options", "nosniff");
  out.set("Content-Security-Policy", "sandbox");
  out.set("Cache-Control", "public, max-age=3600");

  return new Response(res.body, { status: res.status, headers: out });
}
