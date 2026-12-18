import { NextRequest } from "next/server";
import { createHistoryRepo } from "@/backend/repositories/history.repo";
import { requireUser } from "@/backend/services/session";
import { serializeHistory } from "@/backend/schemas/serialize";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const repo = createHistoryRepo(getDb());

    // Single-episode resume lookup (player restore): ?episode=<opaque id>.
    const episodeId = new URL(req.url).searchParams.get("episode");
    if (episodeId) {
      const row = await repo.findEpisode(user.id, episodeId);
      return ok({
        positionSec: row?.positionSec ?? 0,
        durationSec: row?.durationSec ?? 0,
        completed: row?.completed ?? false,
      });
    }

    const rows = await repo.listHistory(user.id, 100);
    return ok({ items: (rows as never[]).map((r) => serializeHistory(r as never)) });
  } catch (err) {
    return errorResponse(err);
  }
}
