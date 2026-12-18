import { NextRequest } from "next/server";
import { createHistoryRepo } from "@/backend/repositories/history.repo";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ animeId: string }> }) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }
  const { animeId } = await ctx.params;
  try {
    const removed = await createHistoryRepo(getDb()).deleteHistory(user.id, decodeURIComponent(animeId));
    return ok({ removed });
  } catch (err) {
    return errorResponse(err);
  }
}
