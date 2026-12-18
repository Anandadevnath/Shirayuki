/**
 * Backend capability detection. Every optional piece of infrastructure is probed
 * here so routes can render an explicit "disabled" state instead of crashing.
 *
 * Hard rule (see plan §Infrastructure): absent DB / AniList / email credentials must
 * NEVER break browsing or playback. Only the feature that needs the missing
 * credential is disabled.
 *
 * Leaf module: reads env only, imports nothing framework-related — unit-testable
 * under `node --test`.
 */

export interface BackendCapabilities {
  database: boolean;
  auth: boolean;
  anilistOAuth: boolean;
  malOAuth: boolean;
  tokenEncryption: boolean;
  email: boolean;
  cron: boolean;
}

export interface BackendEnv {
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  AUTH_SECRET?: string;
  TOKEN_ENCRYPTION_KEY?: string;
  ANILIST_CLIENT_ID?: string;
  ANILIST_CLIENT_SECRET?: string;
  ANILIST_REDIRECT_URI?: string;
  MAL_CLIENT_ID?: string;
  MAL_CLIENT_SECRET?: string;
  MAL_REDIRECT_URI?: string;
  CRON_SECRET?: string;
  SMTP_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  [key: string]: string | undefined;
}

/** Decode a 32-byte key given as base64 or hex. Returns null when invalid. */
export function decodeEncryptionKey(raw: string | undefined): Buffer | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return Buffer.from(trimmed, "hex");
    const b64 = Buffer.from(trimmed, "base64");
    if (b64.length === 32) return b64;
  } catch {
    /* fallthrough */
  }
  return null;
}

export function getCapabilities(env: BackendEnv = process.env): BackendCapabilities {
  const database = Boolean(env.DATABASE_URL);
  return {
    database,
    // Auth needs both a database (for accounts) and a signing secret.
    auth: database && Boolean(env.AUTH_SECRET),
    anilistOAuth: Boolean(env.ANILIST_CLIENT_ID) && Boolean(env.ANILIST_CLIENT_SECRET),
    malOAuth: Boolean(env.MAL_CLIENT_ID) && Boolean(env.MAL_CLIENT_SECRET),
    tokenEncryption: decodeEncryptionKey(env.TOKEN_ENCRYPTION_KEY) !== null,
    email: Boolean(env.SMTP_URL) || Boolean(env.RESEND_API_KEY),
    cron: Boolean(env.CRON_SECRET),
  };
}

/**
 * Capabilities as reported to the client (settings UI). Never leaks secret
 * values — only booleans. `malReady` requires BOTH oauth credentials and a
 * token-encryption key, because tokens cannot be stored safely without one.
 */
export function getPublicCapabilities(env: BackendEnv = process.env) {
  const caps = getCapabilities(env);
  return {
    database: caps.database,
    auth: caps.auth,
    anilist: { configured: caps.anilistOAuth && caps.tokenEncryption },
    myanimelist: { configured: caps.malOAuth && caps.tokenEncryption },
    email: caps.email,
    cron: caps.cron,
  };
}

export type PublicCapabilities = ReturnType<typeof getPublicCapabilities>;
