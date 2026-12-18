/**
 * POST /api/import/preview — dry-run import. Writes NOTHING to the DB except a
 * single-use, expiring preview token (hashed) that apply must present.
 */

import { NextRequest } from "next/server";
import { requireUser } from "@/backend/services/session";
import {
  importPayloadSchema,
  computeChangeSet,
  hasPrototypePollution,
  payloadHash,
} from "@/backend/modules/settings/import.rules";
import { createImportTokenRepo } from "@/backend/repositories/import-token.repo";
import { IMPORT } from "@/backend/config/constants";
import { newOpaqueToken, sha256Hex } from "@/backend/utils/crypto";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  // Size guard before parsing.
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > IMPORT.MAX_BYTES) {
    return fail(413, "Import file is too large (max 5 MB).");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Import must be a JSON file.");
  }
  if (hasPrototypePollution(body)) {
    return fail(422, "Import contains unsafe keys and was rejected.");
  }

  const parsed = importPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return fail(422, parsed.error.issues[0]?.message ?? "Import file has an unexpected shape.");
  }

  try {
    const db = getDb();
    const [watchlistRows, historyRows] = await Promise.all([
      db.watchlistEntry.findMany({ where: { userId: user.id }, select: { animeId: true } }),
      db.watchHistoryEntry.findMany({ where: { userId: user.id }, select: { animeId: true } }),
    ]);
    const changeSet = computeChangeSet(parsed.data, {
      watchlistIds: new Set(watchlistRows.map((r) => r.animeId)),
      historyIds: new Set(historyRows.map((r) => r.animeId)),
    });

    // Issue a single-use preview token bound to (userId, payload hash).
    const token = newOpaqueToken(32);
    const hash = payloadHash(parsed.data);
    await createImportTokenRepo(db).create({
      userId: user.id,
      tokenHash: sha256Hex(token),
      payloadHash: hash,
      summary: changeSet,
      expiresAt: new Date(Date.now() + IMPORT.TOKEN_TTL_MS),
    });

    return ok({ previewToken: token, changeSet, payloadHash: hash });
  } catch (err) {
    return errorResponse(err);
  }
}
