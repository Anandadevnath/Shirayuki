import type { PrismaClient } from "@/lib/db";

export function createImportTokenRepo(db: PrismaClient) {
  return {
    async create(data: {
      userId: string;
      tokenHash: string;
      payloadHash: string;
      summary: unknown;
      expiresAt: Date;
    }) {
      await db.importToken.create({ data: data as never });
    },
    async find(tokenHash: string) {
      return db.importToken.findUnique({ where: { tokenHash } });
    },
    async consume(id: string) {
      await db.importToken.update({ where: { id }, data: { usedAt: new Date() } });
    },
  };
}
