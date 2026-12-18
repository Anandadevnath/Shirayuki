/**
 * DELETE /api/account — delete the signed-in user's account.
 * Revokes the AniList connection first, deletes tracking data, then the user
 * (cascades handle the rest). Documented retention: nothing is retained.
 */

import { requireUser } from "@/backend/services/session";
import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const db = getDb();
    // Revoke the tracker connection before deleting the user (defensive
    // ordering; the cascade would remove it anyway).
    await createTrackerRepo(db).remove(user.id, "ANILIST");

    await db.$transaction(async (tx) => {
      await tx.episodeProgress.deleteMany({ where: { userId: user.id } });
      await tx.watchHistoryEntry.deleteMany({ where: { userId: user.id } });
      await tx.watchlistEntry.deleteMany({ where: { userId: user.id } });
      await tx.syncJob.deleteMany({ where: { userId: user.id } });
      // Deleting the user cascades to accounts/sessions/settings/tokens.
      await tx.user.delete({ where: { id: user.id } });
    });

    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
