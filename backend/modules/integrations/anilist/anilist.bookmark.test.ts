import { test } from "node:test";
import assert from "node:assert/strict";

import { resolveForBookmark } from "./anilist.bookmark.ts";
import type { AniListSearchFn } from "./anilist.mapping.service.ts";

/**
 * Minimal Prisma double. `resolveForBookmark` only touches
 * `animeMapping.findFirst` (via findVerifiedMapping) and, through
 * `resolveMapping`, `animeMapping.findMany` (conflict check + candidate
 * upsert). We model just enough to drive each branch.
 */
function fakeDb(opts: {
  verified?: { providerId: string; anilistId: number } | null;
  conflictIds?: number[];
  onUpsert?: (row: { providerId: string; anilistId: number; status: string }) => void;
}) {
  const rows: Array<Record<string, unknown>> = [];
  return {
    animeMapping: {
      async findFirst() {
        return opts.verified ? { ...opts.verified, status: "VERIFIED" } : null;
      },
      async findMany() {
        return (opts.conflictIds ?? []).map((anilistId) => ({ anilistId }));
      },
      async updateMany() {
        return { count: 0 };
      },
      async upsert({ where, update, create }: { where: { providerId_anilistId: { providerId: string; anilistId: number } }; update: Record<string, unknown>; create: Record<string, unknown> }) {
        const row: Record<string, unknown> = { ...where.providerId_anilistId, ...create, ...update };
        rows.push(row);
        opts.onUpsert?.({ providerId: String(row.providerId), anilistId: Number(row.anilistId), status: String(row.status) });
        return row;
      },
    },
    // verifyMapping runs inside $transaction; emulate by passing this same db.
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      return fn(this);
    },
    rows,
  } as unknown as Parameters<typeof resolveForBookmark>[0] & { rows: Array<Record<string, unknown>> };
}

const searchReturning =
  (results: Array<{ anilistId: number; title: string; year?: number | null; episodes?: number | null; type?: string | null; altTitles?: string[] }>): AniListSearchFn =>
  async () =>
    results.map((r) => ({
      anilistId: r.anilistId,
      title: r.title,
      altTitles: r.altTitles ?? [],
      type: r.type ?? "TV",
      year: r.year ?? null,
      episodes: r.episodes ?? null,
    }));

test("already-mapped title short-circuits without a search", async () => {
  let searched = false;
  const db = fakeDb({ verified: { providerId: "boruto-1", anilistId: 97940 } });
  const result = await resolveForBookmark(
    db,
    { animeId: "boruto-1", title: "Boruto", type: "TV" },
    {
      search: async () => {
        searched = true;
        return [];
      },
    },
  );
  assert.deepEqual(result, { mapped: true, anilistId: 97940 });
  assert.equal(searched, false, "an already-verified mapping must not trigger a search");
});

test("an exact title/format/year match auto-verifies and returns the id", async () => {
  const db = fakeDb({});
  const result = await resolveForBookmark(
    db,
    { animeId: "jjk-1", title: "Jujutsu Kaisen", type: "TV" },
    {
      search: searchReturning([
        { anilistId: 113415, title: "Jujutsu Kaisen", year: 2020, episodes: 24 },
      ]),
    },
  );
  assert.equal(result.mapped, true);
  assert.equal(result.anilistId, 113415);
});

test("an ambiguous match stays unmapped and stores candidates", async () => {
  const stored: string[] = [];
  const db = fakeDb({
    onUpsert: (row) => stored.push(`${row.providerId}:${row.anilistId}:${row.status}`),
  });
  const result = await resolveForBookmark(
    db,
    { animeId: "jjk-1", title: "Jujutsu Kaisen", type: "TV" },
    {
      // Two near-identical candidates → no unambiguous winner → not auto-verified.
      search: searchReturning([
        { anilistId: 113415, title: "Jujutsu Kaisen", year: 2020, episodes: 24 },
        { anilistId: 145064, title: "Jujutsu Kaisen 2nd Season", year: 2023, episodes: 23 },
      ]),
    },
  );
  assert.equal(result.mapped, false);
  assert.equal(result.anilistId, null);
  assert.ok(stored.length > 0, "candidates must be persisted for the settings UI");
});

test("no search results leaves the title unmapped", async () => {
  const db = fakeDb({});
  const result = await resolveForBookmark(
    db,
    { animeId: "unknown-1", title: "Some Nonexistent Show", type: "TV" },
    { search: searchReturning([]) },
  );
  assert.equal(result.mapped, false);
  assert.equal(result.anilistId, null);
});
