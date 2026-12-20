import { test } from "node:test";
import assert from "node:assert/strict";
import { orderSeasons, nextUpIndex } from "./seasons.ts";
import type { SeasonModel } from "../providers/types.ts";

const mk = (id: string, o: Partial<SeasonModel> = {}): SeasonModel => ({
  id, title: id, jname: null, poster: null, type: null, year: null,
  episodes: { sub: null, dub: null }, order: null, isCurrent: false, season: null, part: null, ...o,
}) as SeasonModel;

test("orderSeasons sorts by explicit order, then season and part", () => {
  const out = orderSeasons([mk("c", { season: 2, part: 1 }), mk("a", { season: 1 }), mk("b", { season: 1, part: 2 })]);
  assert.deepEqual(out.map((s) => s.id), ["a", "b", "c"]);
  assert.deepEqual(orderSeasons([mk("y", { order: 2 }), mk("x", { order: 1 })]).map((s) => s.id), ["x", "y"]);
});

test("nextUpIndex picks the first unfinished entry after the current one", () => {
  const list = [mk("a"), mk("b", { isCurrent: true }), mk("c"), mk("d")];
  assert.equal(nextUpIndex(list, () => false), 2);
  assert.equal(nextUpIndex(list, (id) => id === "c"), 3);
  assert.equal(nextUpIndex(list, () => true), -1);
});

test("nextUpIndex starts from the beginning when the current entry is not in the list", () => {
  assert.equal(nextUpIndex([mk("a"), mk("b")], () => false), 0);
});
