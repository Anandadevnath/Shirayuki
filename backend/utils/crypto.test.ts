import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import {
  encryptSecret,
  decryptSecret,
  hmacSign,
  safeEqual,
  newOpaqueToken,
  TokenEncryptionError,
} from "./crypto.ts";
import { decodeEncryptionKey } from "../config/capabilities.ts";

const KEY_HEX = randomBytes(32).toString("hex");
const KEY_B64 = randomBytes(32).toString("base64");

test("encrypt/decrypt round-trips with a hex key", () => {
  const secret = "mal-access-token-abc123";
  const enc = encryptSecret(secret, KEY_HEX);
  assert.notEqual(enc, secret);
  assert.equal(decryptSecret(enc, KEY_HEX), secret);
});

test("encrypt/decrypt round-trips with a base64 key", () => {
  const secret = "refresh-token-xyz";
  assert.equal(decryptSecret(encryptSecret(secret, KEY_B64), KEY_B64), secret);
});

test("ciphertext uses a fresh IV per call (same plaintext differs)", () => {
  assert.notEqual(encryptSecret("same", KEY_HEX), encryptSecret("same", KEY_HEX));
});

test("tampered ciphertext fails GCM authentication", () => {
  const enc = encryptSecret("token", KEY_HEX);
  const buf = Buffer.from(enc, "base64");
  buf[buf.length - 1] ^= 0xff; // flip a ciphertext bit
  assert.throws(() => decryptSecret(buf.toString("base64"), KEY_HEX));
});

test("missing/invalid key throws TokenEncryptionError (no plaintext fallback)", () => {
  assert.throws(() => encryptSecret("x", undefined), TokenEncryptionError);
  assert.throws(() => encryptSecret("x", "not-a-key"), TokenEncryptionError);
  const wrongLen = randomBytes(20).toString("hex");
  assert.throws(() => encryptSecret("x", wrongLen), TokenEncryptionError);
});

test("decodeEncryptionKey rejects wrong-length material", () => {
  assert.equal(decodeEncryptionKey(undefined), null);
  assert.equal(decodeEncryptionKey("short"), null);
  assert.equal(decodeEncryptionKey(randomBytes(32).toString("hex"))?.length, 32);
  const b64 = randomBytes(32).toString("base64");
  assert.equal(decodeEncryptionKey(b64)?.length, 32);
});

test("hmacSign is deterministic and key-dependent", () => {
  const a = hmacSign("payload", KEY_HEX);
  assert.equal(a, hmacSign("payload", KEY_HEX));
  assert.notEqual(a, hmacSign("payload", KEY_B64));
  assert.notEqual(a, hmacSign("payload2", KEY_HEX));
});

test("safeEqual compares without length leakage and rejects mismatches", () => {
  const t = newOpaqueToken(16);
  assert.equal(safeEqual(t, t), true);
  assert.equal(safeEqual(t, t.slice(0, -1) + "X"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});

test("newOpaqueToken is url-safe and unique", () => {
  const a = newOpaqueToken();
  const b = newOpaqueToken();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
});
