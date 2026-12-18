import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** POST /api/integrations/anilist/disconnect — delete stored tokens. */
export async function POST() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    await createTrackerRepo(getDb()).remove(user.id, "ANILIST");
    return ok({ disconnected: true });
  } catch (err) {
    return errorResponse(err);
  }
}
