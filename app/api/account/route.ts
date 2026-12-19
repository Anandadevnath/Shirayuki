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
    await createTrackerRepo(db).remove(user.id, "ANILIST");

    await db.$transaction(async (tx) => {
      await tx.episodeProgress.deleteMany({ where: { userId: user.id } });
      await tx.watchHistoryEntry.deleteMany({ where: { userId: user.id } });
      await tx.watchlistEntry.deleteMany({ where: { userId: user.id } });
      await tx.syncJob.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
    });

    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
