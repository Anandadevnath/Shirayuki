import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireUser } from "@/backend/services/session";
import { serializeTrackerConnection, serializeSyncJob } from "@/backend/schemas/serialize";
import { getCapabilities } from "@/backend/config/capabilities";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** GET /api/integrations/myanimelist/status — connection + recent jobs. */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const db = getDb();
    const [connection, jobs] = await Promise.all([
      createTrackerRepo(db).find(user.id, "MYANIMELIST"),
      db.syncJob.findMany({
        where: { userId: user.id, provider: "MYANIMELIST" },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true, operation: true, status: true, attempts: true,
          nextRetryAt: true, lastError: true, createdAt: true, completedAt: true,
        },
      }),
    ]);

    const caps = getCapabilities();
    return ok({
      configured: caps.malOAuth && caps.tokenEncryption,
      connection: connection ? serializeTrackerConnection(connection) : null,
      jobs: jobs.map(serializeSyncJob),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
