/**
 * AniList API client (GraphQL). SERVER-SIDE ONLY — the app's CSP
 * `connect-src 'self'` forbids browser calls to anilist.co, so every AniList
 * request is proxied through our routes.
 *
 * Official API only: OAuth 2.0 authorization-code + the GraphQL endpoint at
 * https://graphql.anilist.co. No scraping, no browser automation, no AniList
 * passwords. All requests are bounded with a timeout and never log tokens.
 */

export const ANILIST_GRAPHQL_URL = "https://graphql.anilist.co";
export const ANILIST_AUTHORIZE_URL = "https://anilist.co/api/v2/oauth/authorize";
export const ANILIST_TOKEN_URL = "https://anilist.co/api/v2/oauth/token";

export class AniListApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "AniListApiError";
    this.status = status;
  }
}

const TIMEOUT_MS = 10_000;

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; status?: number }>;
}

async function gql<T>(
  query: string,
  variables: Record<string, unknown>,
  accessToken?: string,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
      cache: "no-store",
    });
    // AniList returns 200 with an `errors` array for many failures, and 400/401
    // for auth/validation. Treat both as errors.
    const json = (await res.json().catch(() => ({}))) as GraphQLResponse<T>;
    if (!res.ok || (json.errors && json.errors.length > 0)) {
      const message = json.errors?.[0]?.message ?? `AniList request failed (${res.status})`;
      throw new AniListApiError(res.status, message);
    }
    if (!json.data) throw new AniListApiError(res.status, "AniList returned no data.");
    return json.data;
  } finally {
    clearTimeout(timer);
  }
}

/* ── OAuth token exchange (REST, not GraphQL) ─────────────────────────────── */

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
}

export interface AniListTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date;
}

/**
 * Exchange the authorization code. AniList's code exchange takes JSON (not form
 * encoded) and does NOT use PKCE.
 */
export async function exchangeCode(opts: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirectUri: string;
}): Promise<AniListTokens> {
  const res = await fetch(ANILIST_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: opts.redirectUri,
      code: opts.code,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new AniListApiError(res.status, `AniList code exchange failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  const json = (await res.json()) as TokenResponse;
  return {
    accessToken: json.access_token,
    // AniList does not issue refresh tokens; the token is long-lived.
    refreshToken: json.refresh_token ?? null,
    expiresAt: new Date(Date.now() + json.expires_in * 1000),
  };
}

/** Build the authorization URL (no PKCE, no code_challenge). */
export function buildAuthorizeUrl(opts: { clientId: string; redirectUri: string; state: string }): string {
  const url = new URL(ANILIST_AUTHORIZE_URL);
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("state", opts.state);
  return url.toString();
}

/* ── GraphQL queries / mutations ──────────────────────────────────────────── */

export interface AniListMedia {
  anilistId: number;
  title: string;
  altTitles: string[];
  type: string | null;
  year: number | null;
  episodes: number | null;
  idMal: number | null;
}

const MEDIA_SEARCH = `
query ($search: String, $type: MediaType, $perPage: Int) {
  Page(page: 1, perPage: $perPage) {
    media(search: $search, type: $type, sort: SEARCH_MATCH) {
      id
      idMal
      episodes
      seasonYear
      format
      title { romaji english native }
      synonyms
    }
  }
}`;

interface RawMedia {
  id: number;
  idMal: number | null;
  episodes: number | null;
  seasonYear: number | null;
  format: string | null;
  title: { romaji?: string | null; english?: string | null; native?: string | null };
  synonyms?: string[] | null;
}

function mapMedia(m: RawMedia): AniListMedia {
  const alt: string[] = [];
  const t = m.title ?? {};
  if (t.english) alt.push(t.english);
  if (t.romaji) alt.push(t.romaji);
  if (t.native) alt.push(t.native);
  if (m.synonyms) alt.push(...m.synonyms);
  const primary = t.romaji || t.english || t.native || "";
  return {
    anilistId: m.id,
    title: primary,
    altTitles: [...new Set(alt)],
    type: m.format ?? null,
    year: m.seasonYear ?? null,
    episodes: typeof m.episodes === "number" ? m.episodes : null,
    idMal: m.idMal ?? null,
  };
}

/** Search AniList media by title. Identity must be resolved this way. */
export async function searchMedia(opts: {
  query: string;
  type?: string | null;
  limit?: number;
}): Promise<AniListMedia[]> {
  const data = await gql<{ Page: { media: RawMedia[] } }>(MEDIA_SEARCH, {
    search: opts.query,
    type: anilistMediaType(opts.type),
    perPage: Math.min(opts.limit ?? 10, 20),
  });
  return (data.Page?.media ?? []).map(mapMedia);
}

/** Map a provider type to AniList's MediaType enum (or null = any). */
function anilistMediaType(type: string | null | undefined): string | null {
  if (!type) return null;
  switch (type.trim().toUpperCase()) {
    case "TV":
      return "ANIME";
    case "MOVIE":
    case "OVA":
    case "ONA":
    case "SPECIAL":
      return "ANIME";
    default:
      return "ANIME";
  }
}

/** Fetch the authenticated user's AniList profile (id + name). */
export async function getViewer(accessToken: string): Promise<{ id: number; name: string }> {
  const data = await gql<{ Viewer: { id: number; name: string } }>(
    `query { Viewer { id name } }`,
    {},
    accessToken,
  );
  return data.Viewer;
}

/** Read the user's current list entry for one media id (null if not on list). */
export async function getListEntry(
  accessToken: string,
  mediaId: number,
): Promise<{ status: string; progress: number } | null> {
  const data = await gql<{ Media: { mediaListEntry: { status: string; progress: number } | null } }>(
    `query ($id: Int) { Media(id: $id) { mediaListEntry { status progress } } }`,
    { id: mediaId },
    accessToken,
  );
  return data.Media?.mediaListEntry ?? null;
}

/**
 * Save a list entry. ONLY status + progress are ever sent — score, notes and
 * private flags are never touched. Throws on failure so the caller retries.
 */
export async function saveListEntry(opts: {
  accessToken: string;
  mediaId: number;
  status?: string;
  progress?: number;
}): Promise<void> {
  await gql(
    `mutation ($mediaId: Int, $status: MediaListStatus, $progress: Int) {
      SaveMediaListEntry(mediaId: $mediaId, status: $status, progress: $progress) {
        id status progress
      }
    }`,
    { mediaId: opts.mediaId, status: opts.status ?? null, progress: opts.progress ?? null },
    opts.accessToken,
  );
}

/** Map an AniList API status to a coarse retry/backoff signal. */
export function classifyAniListStatus(status: number): "auth" | "not_found" | "rate_limited" | "server" | "client" {
  if (status === 401 || status === 403) return "auth";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  return "client";
}
