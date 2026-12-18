/**
 * POST /api/import/apply — apply a previously previewed import.
 *
 * The client re-sends the SAME payload plus the previewToken. We re-authenticate
 * from the session (never trust a body user id), re-validate the payload hash
 * matches what was previewed (reject if changed), verify the token is unused +
 * unexpired, then apply inside ONE transaction.
 */

import { NextRequest } from "next/server";
import { requireUser } from "@/backend/services/session";
import { importPayloadSchema, hasPrototypePollution, payloadHash } from "@/backend/modules/settings/import.rules";
import { createImportTokenRepo } from "@/backend/repositories/import-token.repo";
import { sha256Hex } from "@/backend/utils/crypto";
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

  let body: { previewToken?: unknown; payload?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }

  const token = typeof body.previewToken === "string" ? body.previewToken : "";
  if (!token) return fail(422, "Missing preview token.");
  if (hasPrototypePollution(body.payload)) return fail(422, "Import contains unsafe keys and was rejected.");

  const parsed = importPayloadSchema.safeParse(body.payload);
  if (!parsed.success) return fail(422, "Import payload has an unexpected shape.");

  const db = getDb();
  const tokenRepo = createImportTokenRepo(db);
  const row = await tokenRepo.find(sha256Hex(token));

  if (!row) return fail(409, "Unknown preview token. Run a new preview.");
  if (row.userId !== user.id) {
    // Foreign user presenting someone else's token.
    return fail(403, "This preview token does not belong to your account.");
  }
  if (row.usedAt !== null) return fail(409, "This preview was already applied.");
  if (row.expiresAt.getTime() <= Date.now()) return fail(409, "This preview expired. Run a new preview.");

  // The client must not have changed the payload since preview.
  if (payloadHash(parsed.data) !== row.payloadHash) {
    return fail(409, "The import changed since it was previewed. Run a new preview.", { code: "PAYLOAD_CHANGED" });
  }

  try {
    await db.$transaction(async (tx) => {
      for (const w of parsed.data.watchlist ?? []) {
        await tx.watchlistEntry.upsert({
          where: { userId_animeId: { userId: user.id, animeId: w.animeId } },
          create: {
            userId: user.id,
            animeId: w.animeId,
            title: w.title,
            status: w.status ?? "PLANNING",
            statusSource: "MANUAL",
            watchedEpisodes: w.watchedEpisodes ?? 0,
            totalEpisodes: w.totalEpisodes ?? null,
          },
          update: {
            title: w.title,
            ...(w.status ? { status: w.status, statusSource: "MANUAL" as const } : {}),
            ...(w.watchedEpisodes !== undefined ? { watchedEpisodes: w.watchedEpisodes } : {}),
            ...(w.totalEpisodes !== undefined ? { totalEpisodes: w.totalEpisodes } : {}),
          },
        });
      }

      for (const h of parsed.data.history ?? []) {
        if (!h.episodeId) continue; // history needs an episode id to be addressable
        await tx.watchHistoryEntry.upsert({
          where: { userId_animeId: { userId: user.id, animeId: h.animeId } },
          create: {
            userId: user.id,
            animeId: h.animeId,
            title: h.title ?? "",
            episodeId: h.episodeId,
            episodeNumber: h.episodeNumber ?? 0,
            seconds: h.seconds ?? 0,
            duration: h.duration ?? 0,
          },
          update: {
            title: h.title ?? "",
            episodeId: h.episodeId,
            episodeNumber: h.episodeNumber ?? 0,
            seconds: h.seconds ?? 0,
            duration: h.duration ?? 0,
          },
        });
      }

      await tx.importToken.update({ where: { id: row.id }, data: { usedAt: new Date() } });
    });

    return ok({ applied: true });
  } catch (err) {
    return errorResponse(err);
  }
}
