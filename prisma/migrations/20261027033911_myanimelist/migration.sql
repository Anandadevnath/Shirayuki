-- MyAnimeList provider support (coexists with AniList).
--
-- The enum value must be added in its own statement (and, under the migration
-- runner, before it is used). TrackerConnection identity columns are RENAMED
-- (not dropped) so existing AniList connections keep their username/id.

-- AlterEnum
ALTER TYPE "TrackerProvider" ADD VALUE IF NOT EXISTS 'MYANIMELIST';

-- Rename provider-agnostic identity columns (preserves existing data).
ALTER TABLE "TrackerConnection" RENAME COLUMN "anilistUserId" TO "trackerUserId";
ALTER TABLE "TrackerConnection" RENAME COLUMN "anilistUsername" TO "trackerUsername";

-- AnimeMapping gains a per-provider external id. `provider` defaults to
-- ANILIST so every existing row is classified correctly; anilistId becomes
-- nullable so MYANIMELIST rows can leave it null.
ALTER TABLE "AnimeMapping" ADD COLUMN "malId" INTEGER;
ALTER TABLE "AnimeMapping" ADD COLUMN "provider" "TrackerProvider" NOT NULL DEFAULT 'ANILIST';
ALTER TABLE "AnimeMapping" ALTER COLUMN "anilistId" DROP NOT NULL;

-- MAL-side uniqueness + lookup indexes (parallel to the AniList ones).
CREATE INDEX "AnimeMapping_malId_status_idx" ON "AnimeMapping"("malId", "status");
CREATE UNIQUE INDEX "AnimeMapping_providerId_malId_key" ON "AnimeMapping"("providerId", "malId");

-- ── Provider-scope the partial "verified" unique indexes ───────────────────
-- Previously the table held one provider, so these were keyed on the id column
-- alone. Now AniList AND MyAnimeList rows coexist, so a verified ANILIST row
-- and a verified MYANIMELIST row for the SAME provider anime must BOTH be
-- allowed → the indexes are recreated scoped by `provider`.
DROP INDEX IF EXISTS "AnimeMapping_verified_providerId_key";
DROP INDEX IF EXISTS "AnimeMapping_verified_anilistId_key";

-- One VERIFIED mapping per provider anime, PER PROVIDER.
CREATE UNIQUE INDEX "AnimeMapping_verified_providerId_provider_key"
    ON "AnimeMapping" ("providerId", "provider")
    WHERE "status" = 'VERIFIED';

-- Two different provider anime cannot both verifiably claim the same AniList id.
CREATE UNIQUE INDEX "AnimeMapping_verified_anilistId_key"
    ON "AnimeMapping" ("anilistId")
    WHERE "status" = 'VERIFIED' AND "provider" = 'ANILIST';

-- Two different provider anime cannot both verifiably claim the same MAL id.
CREATE UNIQUE INDEX "AnimeMapping_verified_malId_key"
    ON "AnimeMapping" ("malId")
    WHERE "status" = 'VERIFIED' AND "provider" = 'MYANIMELIST';
