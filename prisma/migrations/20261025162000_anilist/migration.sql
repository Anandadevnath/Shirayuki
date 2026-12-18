-- Replace MyAnimeList with AniList as the tracker provider.
-- Renames preserve any existing rows; the enum is recreated because Postgres
-- cannot rename an enum value in place across versions.

-- ── TrackerConnection: provider enum value + column renames ────────────────
ALTER TYPE "TrackerProvider" RENAME VALUE 'MYANIMELIST' TO 'ANILIST';
ALTER TABLE "TrackerConnection" RENAME COLUMN "malUserId" TO "anilistUserId";
ALTER TABLE "TrackerConnection" RENAME COLUMN "malUsername" TO "anilistUsername";

-- ── AnimeMapping: malId -> anilistId, malTitle -> anilistTitle ─────────────
ALTER TABLE "AnimeMapping" RENAME COLUMN "malId" TO "anilistId";
ALTER TABLE "AnimeMapping" RENAME COLUMN "malTitle" TO "anilistTitle";

-- Index/constraint names follow the renamed columns.
ALTER INDEX "AnimeMapping_malId_status_idx" RENAME TO "AnimeMapping_anilistId_status_idx";
ALTER INDEX "AnimeMapping_providerId_malId_key" RENAME TO "AnimeMapping_providerId_anilistId_key";

-- ── Partial unique indexes: recreate against the new column name ───────────
DROP INDEX IF EXISTS "AnimeMapping_verified_malId_key";
CREATE UNIQUE INDEX "AnimeMapping_verified_anilistId_key"
    ON "AnimeMapping" ("anilistId")
    WHERE "status" = 'VERIFIED';
