import { test } from "node:test";
import assert from "node:assert/strict";

import { computeChangeSet, hasPrototypePollution, payloadHash, importPayloadSchema } from "./import.rules.ts";

test("detects prototype-polluting keys", () => {
  // A JSON-parsed body (what the route actually receives) CAN carry __proto__ as
  // an own key — that is the real attack vector.
  const parsed = JSON.parse('{"__proto__":{"admin":true}}');
  assert.equal(hasPrototypePollution(parsed), true);
  assert.equal(hasPrototypePollution({ a: { constructor: 1 } }), true);
  assert.equal(hasPrototypePollution({ a: [1, 2, { prototype: 1 }] }), true);
  assert.equal(hasPrototypePollution({ a: { b: 1 } }), false);
  assert.equal(hasPrototypePollution({ watchlist: [{ animeId: "x" }] }), false);
});

test("computes add/update/skip/conflict for a preview", () => {
  const payload = {
    watchlist: [
      { animeId: "new-1", title: "New One" },
      { animeId: "existing-1", title: "Existing" },
      { animeId: "new-1", title: "Duplicate" }, // in-file dup → conflict
    ],
    history: [
      { animeId: "h-new", title: "H", episodeId: "ep1" },
      { animeId: "h-existing", title: "H2", episodeId: "ep2" },
    ],
  };
  const cs = computeChangeSet(payload, {
    watchlistIds: new Set(["existing-1"]),
    historyIds: new Set(["h-existing"]),
  });
  assert.deepEqual(cs.watchlist.add, ["new-1"]);
  assert.deepEqual(cs.watchlist.update, ["existing-1"]);
  assert.deepEqual(cs.watchlist.conflict, ["new-1"]);
  assert.deepEqual(cs.history.add, ["h-new"]);
  assert.deepEqual(cs.history.skip, ["h-existing"]);
  assert.equal(cs.totals.conflict, 1);
});

test("payload hash is stable for the same shaped payload", () => {
  const a = importPayloadSchema.parse({ watchlist: [{ animeId: "x", title: "X" }] });
  const b = importPayloadSchema.parse({ watchlist: [{ animeId: "x", title: "X" }] });
  assert.equal(payloadHash(a), payloadHash(b));
});

test("payload hash changes when the client edits the payload", () => {
  const a = importPayloadSchema.parse({ watchlist: [{ animeId: "x", title: "X" }] });
  const b = importPayloadSchema.parse({ watchlist: [{ animeId: "x", title: "CHANGED" }] });
  assert.notEqual(payloadHash(a), payloadHash(b));
});

test("rejects an oversized watchlist array", () => {
  const big = { watchlist: Array.from({ length: 5001 }, (_, i) => ({ animeId: `a${i}`, title: "t" })) };
  assert.equal(importPayloadSchema.safeParse(big).success, false);
});

test("rejects an invalid status value", () => {
  const bad = { watchlist: [{ animeId: "x", title: "X", status: "WATCHED" }] };
  assert.equal(importPayloadSchema.safeParse(bad).success, false);
});

test("an empty payload is valid (no-op import)", () => {
  assert.equal(importPayloadSchema.safeParse({}).success, true);
});
