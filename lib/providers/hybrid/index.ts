import { z } from "zod";
import { apiFetch } from "../hianime/client";
import { withTimeout } from "../../api/concurrency";
import * as S from "../hianime/schemas";
import * as hianime from "../hianime";
import { fetchGuarded } from "../../api/proxy-guard";
import type { AnimeDetail, ServerCategory, ServerModel, SourcesModel } from "../types";
import {
  ALT_LABELS,
  ALT_PROVIDERS,
  altServerId,
  parseAltServer,
  pickMatch,
  type AltMatch,
  type AltProvider,
} from "./match";

const BLOCKED_TTL_MS = 10 * 60_000;
const blockedServers = new Map<string, number>();

function isBlocked(server: string): boolean {
  const until = blockedServers.get(server);
  if (until === undefined) return false;
  if (until > Date.now()) return true;
  blockedServers.delete(server);
  return false;
}

async function reachable(src: SourcesModel): Promise<boolean> {
  const headers: Record<string, string> = { Accept: "*/*", Range: "bytes=0-0" };
  if (src.referer) {
    headers.Referer = src.referer;
    try {
      headers.Origin = new URL(src.referer).origin;
    } catch {}
  }
  const r = await fetchGuarded(src.m3u8, headers, 5_000);
  if (!r.ok) return r.status !== 403;
  r.res.body?.cancel().catch(() => {});
  return r.res.status !== 403;
}

const MATCH_REVALIDATE = 86_400;
const MATCH_TIMEOUT_MS = 7_000;

const searchData = z
  .object({ results: z.array(z.record(z.string(), z.unknown())).default([]) })
  .passthrough();

async function matchOn(provider: AltProvider, anime: AnimeDetail): Promise<AltMatch | null> {
  const names = [anime.title, anime.jname].filter((q): q is string => !!q);
  const stripped = names.map((q) => q.replace(/[^\p{L}\p{N}]+/gu, " ").trim());
  const queries = [...new Set([...names, ...stripped].filter(Boolean))];
  for (const q of queries) {
    const { data } = await apiFetch(
      `/api/v2/${provider}/search?q=${encodeURIComponent(q)}`,
      S.envelope(searchData),
      { revalidate: MATCH_REVALIDATE, tags: [`alt:${provider}:${anime.id}`] },
    );
    const hit = pickMatch(provider, anime, data.results);
    if (hit) return hit;
  }
  return null;
}

export async function findAlternates(anime: AnimeDetail): Promise<AltMatch[]> {
  const settled = await Promise.all(
    ALT_PROVIDERS.map((p) => withTimeout(matchOn(p, anime), MATCH_TIMEOUT_MS, `match:${p}`)),
  );
  return settled.flatMap((r) => (r.ok && r.data ? [r.data] : []));
}

function isLoopback(url: string): boolean {
  try {
    const h = new URL(url).hostname;
    return h === "localhost" || h === "[::1]" || h.startsWith("127.");
  } catch {
    return true;
  }
}

export function altServers(matches: AltMatch[], category: ServerCategory): ServerModel[] {
  return matches
    .filter((m) => category === "sub" || m.dub !== 0)
    .map((m) => ({ name: ALT_LABELS[m.provider], nameId: altServerId(m), category }));
}

export async function getSources(
  episodeId: string,
  ep: number,
  server: string,
  category: string,
): Promise<SourcesModel | null> {
  const alt = parseAltServer(server);
  if (!alt) {
    if (isBlocked(server)) return null;
    const src = await hianime.getSources(episodeId, ep, server, category);
    if (!src) return null;
    if (await reachable(src)) return src;
    blockedServers.set(server, Date.now() + BLOCKED_TTL_MS);
    return null;
  }
  if (!Number.isInteger(ep) || ep < 1) return null;

  const cat = category === "dub" ? "dub" : "sub";
  const { data } = await apiFetch(
    `/api/v2/${alt.provider}/episode/sources?animeId=${encodeURIComponent(alt.altId)}&ep=${ep}&category=${cat}`,
    S.envelope(S.sourcesData),
    { noStore: true },
  );
  if (data.streamResolved === false || (data.category && data.category !== cat)) return null;

  const viaApiProxy = alt.provider === "reanime" || alt.provider === "anv";
  const link = viaApiProxy ? data.sources[0]?.embeddedUrl : data.link;
  if (viaApiProxy && link && isLoopback(link)) return null;
  const base = hianime.toSourcesModel({ ...data, link }, server, cat);
  if (!base) return null;
  const referer = typeof data.referer === "string" ? data.referer : base.referer;
  return {
    ...base,
    referer: viaApiProxy ? null : referer,
    server: ALT_LABELS[alt.provider],
    tracks: base.tracks.filter((t) => /\.vtt(\?|$)/i.test(t.file)),
  };
}
