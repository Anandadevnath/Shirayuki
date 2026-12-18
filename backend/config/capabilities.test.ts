import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import { getCapabilities, getPublicCapabilities, decodeEncryptionKey } from "./capabilities.ts";

const KEY = randomBytes(32).toString("hex");

test("no env → everything disabled (graceful degradation)", () => {
  const caps = getCapabilities({});
  assert.deepEqual(caps, {
    database: false,
    auth: false,
    anilistOAuth: false,
    malOAuth: false,
    tokenEncryption: false,
    email: false,
    cron: false,
  });
});

test("malOAuth requires MAL client id + secret", () => {
  assert.equal(getCapabilities({ MAL_CLIENT_ID: "id" }).malOAuth, false);
  assert.equal(getCapabilities({ MAL_CLIENT_ID: "id", MAL_CLIENT_SECRET: "s" }).malOAuth, true);
});

test("auth requires BOTH database and AUTH_SECRET", () => {
  assert.equal(getCapabilities({ DATABASE_URL: "postgres://x" }).auth, false);
  assert.equal(getCapabilities({ AUTH_SECRET: "s" }).auth, false);
  assert.equal(getCapabilities({ DATABASE_URL: "postgres://x", AUTH_SECRET: "s" }).auth, true);
});

test("anilistOAuth requires client id + secret", () => {
  assert.equal(getCapabilities({ ANILIST_CLIENT_ID: "id" }).anilistOAuth, false);
  assert.equal(getCapabilities({ ANILIST_CLIENT_ID: "id", ANILIST_CLIENT_SECRET: "s" }).anilistOAuth, true);
});

test("tokenEncryption only with a valid 32-byte key", () => {
  assert.equal(getCapabilities({ TOKEN_ENCRYPTION_KEY: "bad" }).tokenEncryption, false);
  assert.equal(getCapabilities({ TOKEN_ENCRYPTION_KEY: KEY }).tokenEncryption, true);
});

test("email is available via either SMTP_URL or RESEND_API_KEY", () => {
  assert.equal(getCapabilities({ SMTP_URL: "smtp://x" }).email, true);
  assert.equal(getCapabilities({ RESEND_API_KEY: "re_x" }).email, true);
  assert.equal(getCapabilities({}).email, false);
});

test("public capabilities never leak secret values", () => {
  const pub = getPublicCapabilities({
    DATABASE_URL: "postgres://user:pw@h/db",
    AUTH_SECRET: "topsecret",
    ANILIST_CLIENT_ID: "id",
    ANILIST_CLIENT_SECRET: "secret",
    TOKEN_ENCRYPTION_KEY: KEY,
  });
  const serialized = JSON.stringify(pub);
  assert.equal(serialized.includes("topsecret"), false);
  assert.equal(serialized.includes("secret"), false);
  assert.equal(serialized.includes("postgres://"), false);
  assert.deepEqual(pub.anilist, { configured: true });
  assert.equal(pub.database, true);
  assert.equal(pub.auth, true);
});

test("public MyAnimeList mirrors the AniList contract", () => {
  const ready = getPublicCapabilities({
    MAL_CLIENT_ID: "id",
    MAL_CLIENT_SECRET: "secret",
    TOKEN_ENCRYPTION_KEY: KEY,
  });
  assert.deepEqual(ready.myanimelist, { configured: true });

  const noKey = getPublicCapabilities({
    MAL_CLIENT_ID: "id",
    MAL_CLIENT_SECRET: "secret",
    // no TOKEN_ENCRYPTION_KEY → tokens can't be stored
  });
  assert.deepEqual(noKey.myanimelist, { configured: false });
});

test("public AniList is not ready when tokens cannot be encrypted", () => {
  const pub = getPublicCapabilities({
    ANILIST_CLIENT_ID: "id",
    ANILIST_CLIENT_SECRET: "secret",
    // no TOKEN_ENCRYPTION_KEY
  });
  assert.deepEqual(pub.anilist, { configured: false });
});

test("decodeEncryptionKey accepts exactly 32-byte hex/base64", () => {
  assert.equal(decodeEncryptionKey(KEY)?.length, 32);
  assert.equal(decodeEncryptionKey(randomBytes(32).toString("base64"))?.length, 32);
  assert.equal(decodeEncryptionKey("zz"), null);
});
