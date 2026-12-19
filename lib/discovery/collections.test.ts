import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COLLECTIONS,
  DEFAULT_COLLECTION_ID,
  collectionById,
  collectionForBrowseKey,
  collectionPath,
  defaultCollection,
  homeBucket,
  HOME_COLLECTION_KEYS,
} from "./collections.ts";

test("collections: ids are unique", () => {
  const ids = COLLECTIONS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("collections: the default is the neutral All Anime catalogue", () => {
  const def = defaultCollection();
  assert.equal(def.id, DEFAULT_COLLECTION_ID);
  assert.equal(def.label, "All Anime");
  assert.equal(def.title, "Browse Anime");
  assert.equal(def.key, "az-list");
  assert.notEqual(def.key, "most-popular");
});

test("collections: every option has a non-empty label, key and header copy", () => {
  for (const c of COLLECTIONS) {
    assert.ok(c.label.length > 0, `${c.id} label`);
    assert.ok(c.key.length > 0, `${c.id} key`);
    assert.ok(c.title.length > 0, `${c.id} title`);
  }
});

test("collections: Popular, Top Airing and Trending are distinctly mapped", () => {
  const popular = collectionById("popular");
  const airing = collectionById("airing");
  const topAiring = collectionById("top-airing");
  const trending = collectionById("trending");
  assert.equal(popular?.key, "most-popular");
  assert.equal(airing?.key, "top-airing");
  assert.equal(topAiring?.source, "home");
  assert.equal(topAiring?.key, "Top Airing");
  assert.notEqual(airing?.id, topAiring?.id);
  assert.equal(trending?.source, "home");
  assert.equal(trending?.key, "trending");
  assert.notEqual(popular?.key, airing?.key);
});

test("collections: homeBucket maps every home-backed key", () => {
  const home = {
    trending: ["t"],
    topAiring: ["a"],
    latestEpisodes: ["e"],
  };
  assert.deepEqual(homeBucket(home, "trending"), ["t"]);
  assert.deepEqual(homeBucket(home, "Top Airing"), ["a"]);
  assert.deepEqual(homeBucket(home, "Latest Episode"), ["e"]);
  assert.deepEqual(homeBucket(home, "unknown"), []);
});

test("collections: collectionPath gives canonical + shareable URLs", () => {
  assert.equal(collectionPath("all"), "/category");
  assert.equal(collectionPath("popular"), "/category/most-popular");
  assert.equal(collectionPath("airing"), "/category/top-airing");
  assert.equal(collectionPath("trending"), "/category?collection=trending");
  assert.equal(
    collectionPath("latest-episodes"),
    "/category?collection=latest-episodes",
  );
});

test("collections: browse keys resolve back to their collection (first wins)", () => {
  assert.equal(collectionForBrowseKey("az-list")?.id, "all");
  assert.equal(collectionForBrowseKey("most-popular")?.id, "popular");
  assert.equal(collectionForBrowseKey("most-favorite")?.id, "most-favorite");
  assert.equal(collectionForBrowseKey("nonexistent"), undefined);
});

test("collections: home collection keys are exactly the home-backed buckets", () => {
  assert.deepEqual(
    [...HOME_COLLECTION_KEYS].sort(),
    ["Latest Episode", "Top Airing", "trending"],
  );
});
