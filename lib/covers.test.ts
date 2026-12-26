import { test } from "node:test";
import assert from "node:assert/strict";
import { largeCovers } from "./covers.ts";

test("maps AniList ids to large covers and drops anything else", () => {
  const url = "https://s4.anilist.co/file/a.jpg";
  const covers = largeCovers({
    data: {
      Page: {
        media: [
          { id: 1, coverImage: { extraLarge: url } },
          { id: 2, coverImage: { extraLarge: "https://evil.example/a.jpg" } },
          { id: 3, coverImage: null },
          null,
        ],
      },
    },
  });
  assert.deepEqual([...covers], [[1, url]]);
  assert.equal(largeCovers(null).size, 0);
});
