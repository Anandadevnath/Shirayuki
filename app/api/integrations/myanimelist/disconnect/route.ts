import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function POST() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    await createTrackerRepo(getDb()).remove(user.id, "MYANIMELIST");
    return ok({ disconnected: true });
  } catch (err) {
    return errorResponse(err);
  }
}
