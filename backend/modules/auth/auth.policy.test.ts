import { test } from "node:test";
import assert from "node:assert/strict";

import { checkPasswordStrength, GENERIC_AUTH_ERROR, authFailure, normalizeEmail, looksLikeEmail, AUTH_RATE_LIMITS } from "./auth.policy.ts";

test("rejects a too-short password", () => {
  const r = checkPasswordStrength("Ab1");
  assert.equal(r.ok, false);
  assert.equal(r.code, "TOO_SHORT");
});

test("rejects an over-long password", () => {
  const r = checkPasswordStrength("aA1".repeat(100));
  assert.equal(r.ok, false);
  assert.equal(r.code, "TOO_LONG");
});

test("rejects an all-identical password", () => {
  assert.equal(checkPasswordStrength("aaaaaaaa").code, "TOO_SIMPLE");
  assert.equal(checkPasswordStrength("111111111111").code, "TOO_SIMPLE");
});

test("rejects a sequential run", () => {
  assert.equal(checkPasswordStrength("abcd efgh".replace(" ", "")).code, "BREACHED_PATTERN");
  assert.equal(checkPasswordStrength("abcdefgh").code, "BREACHED_PATTERN");
});

test("rejects a short single-class password", () => {
  assert.equal(checkPasswordStrength("lowercase").ok, false); // 9 chars, one class
  assert.equal(checkPasswordStrength("12345678").ok, false);
  // A long single-class password IS allowed (length substitutes for variety).
  assert.equal(checkPasswordStrength("lowercaseonly").ok, true);
});

test("accepts a reasonable mixed password", () => {
  assert.equal(checkPasswordStrength("Shirayuki42").ok, true);
  assert.equal(checkPasswordStrength("a-very-long-passphrase").ok, true);
});

test("sign-in failure is constant regardless of email existence (no enumeration)", () => {
  assert.deepEqual(authFailure(), { error: GENERIC_AUTH_ERROR });
  // The generic message must NOT reveal which field was wrong.
  assert.equal(/not found|no account|incorrect password/i.test(GENERIC_AUTH_ERROR), false);
});

test("email normalization is stable for lookups", () => {
  assert.equal(normalizeEmail("  A@B.COM "), "a@b.com");
  assert.equal(looksLikeEmail("a@b.com"), true);
  assert.equal(looksLikeEmail("nope"), false);
});

test("auth rate limits are defined with sane positive windows", () => {
  for (const cfg of Object.values(AUTH_RATE_LIMITS)) {
    assert.ok(cfg.limit > 0);
    assert.ok(cfg.windowSeconds > 0);
  }
});
