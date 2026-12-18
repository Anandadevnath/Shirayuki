import { z } from "zod";
import { apiFetch } from "../hianime/client";
import { withTimeout } from "../../api/concurrency";
import * as S from "../hianime/schemas";
import * as hianime from "../hianime";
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

/**
 * Hybrid streaming: hianime is the catalog and the first choice for streams;
 * animex / reanime / anikoto / anv are matched by title and appended as backup
 * "servers" (nameId `alt:<provider>:<altId>`). Only streams cross providers —
 * catalog ids stay hianime's, so watchlist/progress keys never change.
 */

// The title → provider-id mapping is stable; one search per title per day.
const MATCH_REVALIDATE = 86_400;
// Per provider, so one slow search can't drop the matches that did resolve.
const MATCH_TIMEOUT_MS = 7_000;

const searchData = z
  .object({ results: z.array(z.record(z.unknown())).default([]) })
  .passthrough();

async function matchOn(provider: AltProvider, anime: AnimeDetail): Promise<AltMatch | null> {
  // Provider search chokes on punctuation (a title like `"0"` returns nothing),
  // so each name is also tried stripped to letters/digits.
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

/** Backup providers that carry this title, in failover order. A provider
 *  that errors or has no match is skipped. */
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

/** One virtual server per backup provider: each provider's own /sources
 *  already walks its servers in order, so listing them all would only
 *  multiply the watch page's sequential timeouts. */
export function altServers(matches: AltMatch[], category: ServerCategory): ServerModel[] {
  return matches
    .filter((m) => category === "sub" || m.dub !== 0)
    .map((m) => ({ name: ALT_LABELS[m.provider], nameId: altServerId(m), category }));
}

/** hianime servers pass straight through; `alt:` servers resolve on their
 *  provider. `ep` must be the real episode number for `alt:` servers. */
export async function getSources(
  episodeId: string,
  ep: number,
  server: string,
  category: string,
): Promise<SourcesModel | null> {
  const alt = parseAltServer(server);
  if (!alt) return hianime.getSources(episodeId, ep, server, category);
  if (!Number.isInteger(ep) || ep < 1) return null;

  const cat = category === "dub" ? "dub" : "sub";
  const { data } = await apiFetch(
    `/api/v2/${alt.provider}/episode/sources?animeId=${encodeURIComponent(alt.altId)}&ep=${ep}&category=${cat}`,
    S.envelope(S.sourcesData),
    { noStore: true },
  );
  // Providers fall back to the other category when one is missing; a sub
  // stream under the DUB tab is a wrong answer, not a backup.
  if (data.streamResolved === false || (data.category && data.category !== cat)) return null;

  // reanime playlists are XOR-obfuscated with IP-bound tokens and anv needs
  // the API's session cookie, so only the API's own proxy can play them.
  // shortcut: an http://localhost API_BASE_URL fails /api/stream's SSRF guard, so these two only play when the API has a public URL.
  const viaApiProxy = alt.provider === "reanime" || alt.provider === "anv";
  const link = viaApiProxy ? data.sources[0]?.embeddedUrl : data.link;
  // Fail here rather than hand the player a URL /api/stream will refuse.
  if (viaApiProxy && link && isLoopback(link)) return null;
  const base = hianime.toSourcesModel({ ...data, link }, server, cat);
  if (!base) return null;
  const referer = typeof data.referer === "string" ? data.referer : base.referer;
  return {
    ...base,
    referer: viaApiProxy ? null : referer,
    server: ALT_LABELS[alt.provider],
    // The player renders WebVTT only (reanime ships .ass).
    tracks: base.tracks.filter((t) => /\.vtt(\?|$)/i.test(t.file)),
  };
}
