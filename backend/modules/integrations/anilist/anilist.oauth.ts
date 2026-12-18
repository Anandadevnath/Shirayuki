/**
 * AniList OAuth. Authorization-code flow, NO PKCE (AniList does not require it).
 * `state` is carried in an encrypted httpOnly cookie and validated on callback.
 * Tokens are AES-256-GCM encrypted at rest with TOKEN_ENCRYPTION_KEY.
 *
 * AniList is a LINKED connection, never a login identity.
 */

import { cookies } from "next/headers";
import type { TrackerRepo, TrackerConnectionRecord } from "../../../repositories/tracker.repo.ts";
import { buildAuthorizeUrl, exchangeCode } from "./anilist.client.ts";
import { encryptSecret, decryptSecret, newOpaqueToken } from "../../../utils/crypto.ts";
import { getCapabilities } from "../../../config/capabilities.ts";

const STATE_COOKIE = "shirayuki_anilist_oauth";
const COOKIE_MAX_AGE = 10 * 60; // 10 min to complete the flow

export interface AniListOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: string | undefined;
}

export function readAniListOAuthConfig(
  env: Record<string, string | undefined> = process.env,
): AniListOAuthConfig | null {
  const caps = getCapabilities(env);
  if (!caps.anilistOAuth) return null;
  return {
    clientId: env.ANILIST_CLIENT_ID!,
    clientSecret: env.ANILIST_CLIENT_SECRET!,
    redirectUri: env.ANILIST_REDIRECT_URI ?? "",
    encryptionKey: env.TOKEN_ENCRYPTION_KEY,
  };
}

interface OAuthStatePayload {
  userId: string;
  nonce: string;
}

/**
 * Begin the flow: seal the authenticated user id in a state cookie and return
 * the AniList authorize URL.
 */
export async function beginAuthorization(
  config: AniListOAuthConfig,
  userId: string,
  redirectUri: string,
): Promise<string> {
  const state = newOpaqueToken(16);
  const payload: OAuthStatePayload = { userId, nonce: state };

  const sealed = encryptSecret(JSON.stringify(payload), config.encryptionKey);
  const store = await cookies();
  store.set(STATE_COOKIE, `${state}.${sealed}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });

  return buildAuthorizeUrl({ clientId: config.clientId, redirectUri, state });
}

export interface CallbackResult {
  userId: string;
  connection: TrackerConnectionRecord;
}

/** Complete the flow: validate state, exchange the code, encrypt + store tokens. */
export async function completeAuthorization(
  config: AniListOAuthConfig,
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
  });

  const connection = await repo.upsertTokens(payload.userId, "ANILIST", {
    accessTokenEnc: encryptSecret(tokens.accessToken, config.encryptionKey),
    refreshTokenEnc: tokens.refreshToken ? encryptSecret(tokens.refreshToken, config.encryptionKey) : null,
    expiresAt: tokens.expiresAt,
    scope: null,
  });

  return { userId: payload.userId, connection };
}

/**
 * Return a usable access token. AniList tokens are long-lived (~1 year) and
 * there is no refresh grant, so an expired token means "reconnect required".
 */
export async function getValidAccessToken(
  config: AniListOAuthConfig,
  repo: TrackerRepo,
  connection: TrackerConnectionRecord,
): Promise<string> {
  const now = Date.now();
  const expired = connection.expiresAt !== null && connection.expiresAt.getTime() - now < 60_000;
  if (expired) {
    await repo.markRevoked(connection.userId, "ANILIST");
    throw new Error("AniList token expired; reconnect required.");
  }
  return decryptSecret(connection.accessTokenEnc, config.encryptionKey);
}
