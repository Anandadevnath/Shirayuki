const MAL_API_BASE = "https://api.myanimelist.net/v2";
export const MAL_AUTHORIZE_URL = "https://myanimelist.net/v1/oauth2/authorize";
const MAL_TOKEN_URL = "https://myanimelist.net/v1/oauth2/token";

export class MalApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "MalApiError";
    this.status = status;
  }
}

const TIMEOUT_MS = 10_000;

async function malFetch(path: string, init: RequestInit & { accessToken?: string; clientId?: string }): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(init.headers as Record<string, string> | undefined),
    };
    if (init.accessToken) headers.Authorization = `Bearer ${init.accessToken}`;
    else if (init.clientId) headers["X-MAL-CLIENT-ID"] = init.clientId;

    const res = await fetch(`${MAL_API_BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await res.text();
    const json = text ? (JSON.parse(text) as unknown) : {};
    if (!res.ok) {
      const detail =
        typeof json === "object" && json && "message" in json
          ? String((json as { message?: unknown }).message ?? "")
          : text;
      throw new MalApiError(res.status, `MyAnimeList request failed (${res.status}): ${detail.slice(0, 300)}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

interface MalTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

interface RawTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

export function buildAuthorizeUrl(opts: { clientId: string; redirectUri: string; state: string; codeChallenge: string }): string {
  const url = new URL(MAL_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("state", opts.state);
  url.searchParams.set("code_challenge", opts.codeChallenge);
  url.searchParams.set("code_challenge_method", "plain");
  return url.toString();
}

const form = (obj: Record<string, string>) => new URLSearchParams(obj).toString();

export async function exchangeCode(opts: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<MalTokens> {
  const res = await fetch(MAL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      grant_type: "authorization_code",
      code: opts.code,
      redirect_uri: opts.redirectUri,
      code_verifier: opts.codeVerifier,
    }),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new MalApiError(res.status, `MyAnimeList code exchange failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = JSON.parse(text) as RawTokenResponse;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? "",
    expiresAt: new Date(Date.now() + json.expires_in * 1000),
  };
}

export async function refreshAccessToken(opts: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<MalTokens> {
  const res = await fetch(MAL_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      grant_type: "refresh_token",
      refresh_token: opts.refreshToken,
    }),
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new MalApiError(res.status, `MyAnimeList token refresh failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = JSON.parse(text) as RawTokenResponse;
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? opts.refreshToken,
    expiresAt: new Date(Date.now() + json.expires_in * 1000),
  };
}

interface MalAnime {
  malId: number;
  title: string;
  altTitles: string[];
  type: string | null;
  year: number | null;
  episodes: number | null;
}

interface RawMalNode {
  node: {
    id: number;
    title: string;
    alternative_titles?: { en?: string | null; ja?: string | null; synonyms?: string[] | null } | null;
    media_type?: string | null;
    start_season?: { year?: number | null } | null;
    num_episodes?: number | null;
    start_date?: string | null;
  };
}

function mapMalAnime(n: RawMalNode["node"]): MalAnime {
  const alt: string[] = [];
  const a = n.alternative_titles ?? {};
  if (a.en) alt.push(a.en);
  if (a.ja) alt.push(a.ja);
  if (a.synonyms) alt.push(...a.synonyms);
  const year = n.start_season?.year ?? (n.start_date ? Number(n.start_date.slice(0, 4)) || null : null);
  return {
    malId: n.id,
    title: n.title,
    altTitles: [...new Set(alt)],
    type: n.media_type ?? null,
    year,
    episodes: typeof n.num_episodes === "number" ? n.num_episodes : null,
  };
}

export async function searchAnime(opts: {
  clientId: string;
  query: string;
  limit?: number;
}): Promise<MalAnime[]> {
  const qs = new URLSearchParams({
    q: opts.query,
    limit: String(Math.min(opts.limit ?? 10, 20)),
    fields: "id,title,alternative_titles,media_type,start_season,start_date,num_episodes",
  });
  const json = (await malFetch(`/anime?${qs.toString()}`, { method: "GET", clientId: opts.clientId })) as {
    data?: RawMalNode[];
  };
  return (json.data ?? []).map((d) => mapMalAnime(d.node));
}

export async function updateListStatus(opts: {
  accessToken: string;
  animeId: number;
  status?: string;
  numWatchedEpisodes?: number;
  isRewatching?: boolean;
}): Promise<void> {
  const body: Record<string, string> = {};
  if (opts.status) body.status = opts.status;
  if (typeof opts.numWatchedEpisodes === "number") body.num_watched_episodes = String(opts.numWatchedEpisodes);
  if (typeof opts.isRewatching === "boolean") body.is_rewatching = String(opts.isRewatching);
  await malFetch(`/anime/${opts.animeId}/my_list_status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form(body),
    accessToken: opts.accessToken,
  });
}

export async function getListStatus(
  accessToken: string,
  animeId: number,
): Promise<{ status: string; numWatchedEpisodes: number } | null> {
  const json = (await malFetch(`/anime/${animeId}/my_list_status`, { method: "GET", accessToken })) as {
    status?: string;
    num_watched_episodes?: number;
  };
  if (!json.status) return null;
  return { status: json.status, numWatchedEpisodes: json.num_watched_episodes ?? 0 };
}

export function classifyMalStatus(status: number): "auth" | "not_found" | "rate_limited" | "server" | "client" {
  if (status === 401 || status === 403) return "auth";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  return "client";
}
