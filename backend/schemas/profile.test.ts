import { test } from "node:test";
import assert from "node:assert/strict";
import { profilePatchSchema } from "./index.ts";

test("profile accepts http(s) urls and empty strings", () => {
  assert.ok(profilePatchSchema.safeParse({ website: "https://example.com", avatarUrl: "http://i.postimg.cc/a.png" }).success);
  assert.ok(profilePatchSchema.safeParse({ website: "", avatarUrl: "" }).success);
});

test("profile rejects script and data urls", () => {
  for (const v of ["javascript:alert(1)", "data:text/html,x", "ftp://example.com/a"]) {
    assert.equal(profilePatchSchema.safeParse({ website: v }).success, false);
    assert.equal(profilePatchSchema.safeParse({ avatarUrl: v }).success, false);
  }
});
