import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { decodeEncryptionKey } from "../config/capabilities.ts";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class TokenEncryptionError extends Error {
  readonly code = "TOKEN_ENCRYPTION_UNAVAILABLE";
  constructor() {
    super("TOKEN_ENCRYPTION_KEY is missing or invalid; cannot encrypt secrets.");
    this.name = "TokenEncryptionError";
  }
}

function requireEncryptionKey(raw: string | undefined): Buffer {
  const key = decodeEncryptionKey(raw);
  if (!key) throw new TokenEncryptionError();
  return key;
}

export function encryptSecret(plaintext: string, rawKey: string | undefined): string {
  const key = requireEncryptionKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ct]).toString("base64");
}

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

export function hmacSign(value: string, rawKey: string | undefined): string {
  const key = requireEncryptionKey(rawKey);
  return createHmac("sha256", key).update(value).digest("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function newOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string): string {
  return createHmac("sha256", "shirayuki-token-hash-v1").update(value).digest("hex");
}
