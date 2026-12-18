/**
 * Import preview tokens (§10). Preview and apply are SEPARATE requests bound by
 * a server-issued, single-use, expiring token that encodes a hash of the
 * validated payload + the authenticated user id.
 *
 * Only the token HASH is stored. Apply re-verifies ownership from the session
 * and that the payload hash matches what was previewed.
 */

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

export type ImportTokenRepo = ReturnType<typeof createImportTokenRepo>;
