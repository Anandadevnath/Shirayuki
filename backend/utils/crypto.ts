/**
 * Backend crypto — the single home for secret-material primitives:
 *   · AES-256-GCM encryption of AniList access tokens at rest.
 *   · HMAC-SHA256 signing for import preview tokens (see §10) and reset tokens.
 *
 * All keying derives from `TOKEN_ENCRYPTION_KEY` (32 bytes, base64 or hex). No
 * secret is ever logged. When the key is absent these throw — callers gate on
 * `getCapabilities().tokenEncryption` first and degrade gracefully.
 *
 * Leaf module: node:crypto only — unit-testable under `node --test`.
 */

import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { decodeEncryptionKey } from "../config/capabilities.ts";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12; // GCM standard nonce
const TAG_BYTES = 16;

export class TokenEncryptionError extends Error {
  readonly code = "TOKEN_ENCRYPTION_UNAVAILABLE";
  constructor() {
    super("TOKEN_ENCRYPTION_KEY is missing or invalid; cannot encrypt secrets.");
    this.name = "TokenEncryptionError";
  }
}

export interface SigningMaterial {
  key: Buffer;
}

/** Resolve the AES-256-GCM key or throw a tagged error. */
export function requireEncryptionKey(raw: string | undefined): Buffer {
  const key = decodeEncryptionKey(raw);
  if (!key) throw new TokenEncryptionError();
  return key;
}

/**
 * Encrypt a UTF-8 string. Output layout: base64( iv ‖ tag ‖ ciphertext ).
 * A fresh random IV per call, so encrypting the same plaintext twice differs.
 */
export function encryptSecret(plaintext: string, rawKey: string | undefined): string {
  const key = requireEncryptionKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
}

/** Decrypt output of {@link encryptSecret}. Throws on tampering (GCM auth failure). */
export function decryptSecret(payload: string, rawKey: string | undefined): string {
  const key = requireEncryptionKey(rawKey);
  const buf = Buffer.from(payload, "base64");
  if (buf.length < IV_BYTES + TAG_BYTES) throw new Error("Ciphertext too short");
  const iv = buf.subarray(0, IV_BYTES);
  const tag = buf.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const ct = buf.subarray(IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/**
 * Sign an arbitrary string with HMAC-SHA256, returning base64url. Used to bind
 * import preview tokens and reset tokens to a server secret without storing them.
 */
export function hmacSign(value: string, rawKey: string | undefined): string {
  const key = requireEncryptionKey(rawKey);
  return createHmac("sha256", key).update(value).digest("base64url");
}

/** Constant-time comparison of two hex/base64 strings. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** The raw value a preview/reset token is built from. */
export function newOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** SHA-256 hex digest — store only the hash of single-use tokens. */
export function sha256Hex(value: string): string {
  return createHmac("sha256", "shirayuki-token-hash-v1").update(value).digest("hex");
}
