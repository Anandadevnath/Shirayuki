import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "./safe-next.ts";

test("keeps same-origin paths", () => {
  assert.equal(safeNext("/watch/a/1?t=5"), "/watch/a/1?t=5");
});

test("rejects external and malformed targets", () => {
  for (const v of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined]) {
    assert.equal(safeNext(v as string | null), "/");
  }
});

test("never loops back to login", () => {
  assert.equal(safeNext("/login?next=/"), "/");
});
