import type { PrismaClient } from "@/lib/db";

export type MappingStatus = "CANDIDATE" | "VERIFIED" | "REJECTED";
export type MappingSource = "SEARCH" | "USER";

export interface MappingRecord {
  id: string;
  providerId: string;
  anilistId: number | null;
  malId: number | null;
  title: string | null;
  anilistTitle: string | null;
  confidence: number;
  score: number;
  source: MappingSource;
  status: MappingStatus;
  verifiedAt: Date | null;
  lastValidatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class MappingConflictError extends Error {
  readonly code = "MAPPING_CONFLICT";
  constructor(message: string) {
    super(message);
    this.name = "MappingConflictError";
  }
}

export async function findVerifiedMapping(db: PrismaClient, providerId: string): Promise<MappingRecord | null> {
  return (await db.animeMapping.findFirst({
    where: { providerId, status: "VERIFIED", provider: "ANILIST" },
  })) as MappingRecord | null;
}

export async function listCandidates(db: PrismaClient, providerId: string): Promise<MappingRecord[]> {
  return (await db.animeMapping.findMany({
    where: { providerId, status: "CANDIDATE", provider: "ANILIST" },
    orderBy: { confidence: "desc" },
  })) as MappingRecord[];
}

export async function verifiedAniListIdsInUse(db: PrismaClient, excludeProviderId: string): Promise<Set<number>> {
  const rows = await db.animeMapping.findMany({
    where: { status: "VERIFIED", provider: "ANILIST", NOT: { providerId: excludeProviderId } },
    select: { anilistId: true },
  });
  return new Set(rows.map((r) => r.anilistId).filter((v): v is number => v !== null));
}

export async function upsertCandidate(
  db: PrismaClient,
  data: {
    providerId: string;
    anilistId: number;
    title: string | null;
    anilistTitle: string | null;
    confidence: number;
    score: number;
  },
): Promise<void> {
  await db.animeMapping.upsert({
    where: { providerId_anilistId: { providerId: data.providerId, anilistId: data.anilistId } },
    update: { confidence: data.confidence, score: data.score, anilistTitle: data.anilistTitle },
    create: { ...data, source: "SEARCH", status: "CANDIDATE" },
  });
}

export async function verifyMapping(
  db: PrismaClient,
  providerId: string,
  anilistId: number,
  source: MappingSource,
): Promise<MappingRecord> {
  return db.$transaction(async (tx) => {
    try {
      await tx.animeMapping.updateMany({
        where: { providerId, status: "VERIFIED", NOT: { anilistId } },
        data: { status: "REJECTED" },
      });
      return (await tx.animeMapping.upsert({
        where: { providerId_anilistId: { providerId, anilistId } },
        update: { status: "VERIFIED", source, verifiedAt: new Date(), lastValidatedAt: new Date() },
        create: {
          providerId,
          anilistId,
          status: "VERIFIED",
          source,
          verifiedAt: new Date(),
          lastValidatedAt: new Date(),
        },
      })) as MappingRecord;
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new MappingConflictError(
          "That AniList entry is already linked to a different title. Resolve the conflict before linking.",
        );
      }
      throw err;
    }
  });
}
