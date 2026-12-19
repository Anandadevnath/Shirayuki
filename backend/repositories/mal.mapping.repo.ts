import type { PrismaClient } from "@/lib/db";
import type { MappingRecord, MappingSource } from "./mapping.repo.ts";
import { MappingConflictError } from "./mapping.repo.ts";

export async function findVerifiedMapping(db: PrismaClient, providerId: string): Promise<MappingRecord | null> {
  return (await db.animeMapping.findFirst({
    where: { providerId, status: "VERIFIED", provider: "MYANIMELIST" },
  })) as MappingRecord | null;
}

export async function verifiedMalIdsInUse(db: PrismaClient, excludeProviderId: string): Promise<Set<number>> {
  const rows = await db.animeMapping.findMany({
    where: { status: "VERIFIED", provider: "MYANIMELIST", NOT: { providerId: excludeProviderId } },
    select: { malId: true },
  });
  return new Set(rows.map((r) => r.malId).filter((v): v is number => v !== null));
}

export async function upsertCandidate(
  db: PrismaClient,
  data: {
    providerId: string;
    malId: number;
    title: string | null;
    anilistTitle: string | null;
    confidence: number;
    score: number;
  },
): Promise<void> {
  await db.animeMapping.upsert({
    where: { providerId_malId: { providerId: data.providerId, malId: data.malId } },
    update: { confidence: data.confidence, score: data.score, anilistTitle: data.anilistTitle },
    create: { ...data, provider: "MYANIMELIST", source: "SEARCH", status: "CANDIDATE" },
  });
}

export async function verifyMapping(
  db: PrismaClient,
  providerId: string,
  malId: number,
  source: MappingSource,
): Promise<MappingRecord> {
  return db.$transaction(async (tx) => {
    try {
      await tx.animeMapping.updateMany({
        where: { providerId, status: "VERIFIED", provider: "MYANIMELIST", NOT: { malId } },
        data: { status: "REJECTED" },
      });
      const existing = await tx.animeMapping.findFirst({
        where: { providerId, malId, provider: "MYANIMELIST" },
        select: { id: true },
      });
      if (existing) {
        return (await tx.animeMapping.update({
          where: { id: existing.id },
          data: { status: "VERIFIED", source, verifiedAt: new Date(), lastValidatedAt: new Date() },
        })) as MappingRecord;
      }
      return (await tx.animeMapping.create({
        data: {
          providerId,
          malId,
          provider: "MYANIMELIST",
          status: "VERIFIED",
          source,
          verifiedAt: new Date(),
          lastValidatedAt: new Date(),
        },
      })) as MappingRecord;
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new MappingConflictError(
          "That MyAnimeList entry is already linked to a different title. Resolve the conflict before linking.",
        );
      }
      throw err;
    }
  });
}
