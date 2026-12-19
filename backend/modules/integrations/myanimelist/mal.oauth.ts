import { cookies } from "next/headers";
import type { TrackerRepo, TrackerConnectionRecord } from "../../../repositories/tracker.repo.ts";
import { buildAuthorizeUrl, exchangeCode, refreshAccessToken } from "./mal.client.ts";
import { encryptSecret, decryptSecret, newOpaqueToken } from "../../../utils/crypto.ts";
import { getCapabilities } from "../../../config/capabilities.ts";

const STATE_COOKIE = "shirayuki_mal_oauth";
const COOKIE_MAX_AGE = 10 * 60;

interface MalOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: string | undefined;
}

export function readMalOAuthConfig(
  env: Record<string, string | undefined> = process.env,
): MalOAuthConfig | null {
  const caps = getCapabilities(env);
  if (!caps.malOAuth) return null;
  return {
    clientId: env.MAL_CLIENT_ID!,
    clientSecret: env.MAL_CLIENT_SECRET!,
    redirectUri: env.MAL_REDIRECT_URI ?? "",
    encryptionKey: env.TOKEN_ENCRYPTION_KEY,
  };
}

interface OAuthStatePayload {
  userId: string;
  nonce: string;
  codeVerifier: string;
}

export async function beginAuthorization(
  config: MalOAuthConfig,
  userId: string,
  redirectUri: string,
): Promise<string> {
  const state = newOpaqueToken(16);
  const codeVerifier = newOpaqueToken(32);
  const payload: OAuthStatePayload = { userId, nonce: state, codeVerifier };

  const sealed = encryptSecret(JSON.stringify(payload), config.encryptionKey);
  const store = await cookies();
  store.set(STATE_COOKIE, `${state}.${sealed}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });

  return buildAuthorizeUrl({
    clientId: config.clientId,
    redirectUri,
    state,
    codeChallenge: codeVerifier,
  });
}

interface CallbackResult {
  userId: string;
  connection: TrackerConnectionRecord;
}

export async function completeAuthorization(
  config: MalOAuthConfig,
  repo: TrackerRepo,
  params: { code: string | null; state: string | null },
  redirectUri: string,
): Promise<CallbackResult> {
  if (!params.code || !params.state) throw new Error("Missing OAuth code or state.");

  const store = await cookies();
  const cookie = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  if (!cookie) throw new Error("OAuth state cookie missing (flow expired).");

  const dot = cookie.indexOf(".");
  const cookieState = dot > 0 ? cookie.slice(0, dot) : "";
  const sealed = dot > 0 ? cookie.slice(dot + 1) : "";
  if (cookieState !== params.state) throw new Error("OAuth state mismatch (possible CSRF).");

  let payload: OAuthStatePayload;
  try {
    payload = JSON.parse(decryptSecret(sealed, config.encryptionKey)) as OAuthStatePayload;
  } catch {
    throw new Error("OAuth state cookie could not be decrypted.");
  }
  if (payload.nonce !== params.state) throw new Error("OAuth state nonce mismatch.");

  const tokens = await exchangeCode({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    code: params.code,
    redirectUri,
    codeVerifier: payload.codeVerifier,
  });

  const connection = await repo.upsertTokens(payload.userId, "MYANIMELIST", {
    accessTokenEnc: encryptSecret(tokens.accessToken, config.encryptionKey),
    refreshTokenEnc: tokens.refreshToken ? encryptSecret(tokens.refreshToken, config.encryptionKey) : null,
    expiresAt: tokens.expiresAt,
    scope: null,
  });

  return { userId: payload.userId, connection };
}

export async function getValidAccessToken(
  config: MalOAuthConfig,
  repo: TrackerRepo,
  connection: TrackerConnectionRecord,
): Promise<string> {
  const now = Date.now();
  const expired = connection.expiresAt !== null && connection.expiresAt.getTime() - now < 60_000;
  if (!expired) return decryptSecret(connection.accessTokenEnc, config.encryptionKey);

  const refreshToken = connection.refreshTokenEnc
    ? decryptSecret(connection.refreshTokenEnc, config.encryptionKey)
    : null;
  if (!refreshToken) {
    await repo.markRevoked(connection.userId, "MYANIMELIST");
    throw new Error("MyAnimeList token expired and no refresh token is stored; reconnect required.");
  }

  try {
    const refreshed = await refreshAccessToken({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      refreshToken,
    });
    await repo.upsertTokens(connection.userId, "MYANIMELIST", {
      accessTokenEnc: encryptSecret(refreshed.accessToken, config.encryptionKey),
      refreshTokenEnc: refreshed.refreshToken ? encryptSecret(refreshed.refreshToken, config.encryptionKey) : connection.refreshTokenEnc,
      expiresAt: refreshed.expiresAt,
      scope: connection.scope,
      trackerUserId: connection.trackerUserId,
      trackerUsername: connection.trackerUsername,
    });
    return refreshed.accessToken;
  } catch {
    await repo.markRevoked(connection.userId, "MYANIMELIST");
    throw new Error("MyAnimeList token refresh failed; reconnect required.");
  }
}
