import { test } from "node:test";
import assert from "node:assert/strict";

import { buildAuthorizeUrl, classifyMalStatus, MAL_AUTHORIZE_URL } from "./mal.client.ts";

test("the MAL authorize URL carries the required PKCE plain challenge", () => {
  const url = new URL(
    buildAuthorizeUrl({
      clientId: "abc123",
      redirectUri: "https://example.com/api/integrations/myanimelist/callback",
      state: "st4te",
      codeChallenge: "verifier-value",
    }),
  );
  assert.equal(url.origin + url.pathname, MAL_AUTHORIZE_URL);
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("client_id"), "abc123");
  assert.equal(url.searchParams.get("state"), "st4te");
  // PKCE: plain method, challenge == verifier.
  assert.equal(url.searchParams.get("code_challenge_method"), "plain");
  assert.equal(url.searchParams.get("code_challenge"), "verifier-value");
  assert.equal(url.searchParams.get("redirect_uri"), "https://example.com/api/integrations/myanimelist/callback");
});

test("classifyMalStatus buckets HTTP codes for retry/backoff", () => {
  assert.equal(classifyMalStatus(401), "auth");
  assert.equal(classifyMalStatus(403), "auth");
  assert.equal(classifyMalStatus(404), "not_found");
  assert.equal(classifyMalStatus(429), "rate_limited");
  assert.equal(classifyMalStatus(500), "server");
  assert.equal(classifyMalStatus(400), "client");
});
