import { drainSyncJobsInBackground } from "@/backend/jobs/drain";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** POST /api/integrations/myanimelist/sync/retry — re-open this provider's failed jobs. */
export async function POST() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const db = getDb();
    const res = await db.syncJob.updateMany({
      where: {
        userId: user.id,
        provider: "MYANIMELIST",
        status: { in: ["PERMANENTLY_FAILED", "RETRY_SCHEDULED"] },
      },
      data: { status: "PENDING", nextRetryAt: null, leaseOwner: null, leaseExpiresAt: null },
    });
    void drainSyncJobsInBackground(db);
    return ok({ requeued: res.count });
  } catch (err) {
    return errorResponse(err);
  }
}
