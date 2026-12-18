import { test } from "node:test";
import assert from "node:assert/strict";
import { altServerId, parseAltServer, pickMatch, type MatchTarget } from "./match.ts";

const frieren: MatchTarget = {
  title: "Frieren: Beyond Journey's End",
  jname: "Sousou no Frieren",
  type: "TV",
  episodes: { sub: 28, dub: 28 },
};

// Trimmed from live /search?q=frieren responses.
const animex = [
  { id: "x", publicId: "sousou-no-frieren-154587", title: "Frieren: Beyond Journey’s End", jname: "Sousou no Frieren", type: "TV", episodes: { sub: 28, dub: 28, total: 28 } },
];
const anikoto = [
  { id: "8384", title: "Frieren: Beyond Journey's End Season 2", jname: "Sousou no Frieren 2nd Season", type: "TV", episodes: { sub: 10, dub: 10, total: 10 }, url: "https://anikototv.bz/watch/frieren-beyond-journey-s-end-season-2-cp7ym" },
  { id: "6351", title: "Frieren: Beyond Journey's End", jname: "Sousou no Frieren", type: "TV", episodes: { sub: 28, dub: 28, total: 28 }, url: "https://anikototv.bz/watch/frieren-beyond-journey-s-end-c6fbj" },
];
const anv = [
  { id: "frieren-beyond-journey-s-end-c6fbj", title: "Frieren: Beyond Journey's End", romajiTitle: "Sousou no Frieren", format: "TV", episodes: 28 },
];

test("matches each provider on its accepted id field", () => {
  assert.equal(pickMatch("animex", frieren, animex)?.altId, "sousou-no-frieren-154587");
  assert.equal(pickMatch("anikoto", frieren, anikoto)?.altId, "frieren-beyond-journey-s-end-c6fbj");
  assert.equal(pickMatch("anv", frieren, anv)?.altId, "frieren-beyond-journey-s-end-c6fbj");
  assert.equal(pickMatch("anv", frieren, anv)?.dub, null);
});

test("rejects a different season, type or episode total", () => {
  assert.equal(pickMatch("anikoto", frieren, anikoto.slice(0, 1)), null);
  assert.equal(pickMatch("anv", { ...frieren, type: "MOVIE" }, anv), null);
  assert.equal(pickMatch("anv", frieren, [{ ...anv[0], episodes: 12 }]), null);
  // small drift on an airing show is fine
  assert.ok(pickMatch("anv", frieren, [{ ...anv[0], episodes: 27 }]));
});

test("rejects ids that are not a plain slug", () => {
  assert.equal(pickMatch("anv", frieren, [{ ...anv[0], id: "../scrapling/fetch" }]), null);
});

test("alt server ids round-trip and reject unknown providers or unsafe ids", () => {
  const id = altServerId({ provider: "animex", altId: "sousou-no-frieren-154587" });
  assert.deepEqual(parseAltServer(id), { provider: "animex", altId: "sousou-no-frieren-154587" });
  assert.equal(parseAltServer("alt:scrapling:fetch"), null);
  assert.equal(parseAltServer("alt:animex:../../scrapling/fetch?url=x"), null);
  assert.equal(parseAltServer("HD-2"), null);
});
