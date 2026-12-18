import { NextRequest } from "next/server";
import { anilistSyncRequestSchema } from "@/backend/schemas";
import { enqueueFullSync, enqueueCompletionSync } from "@/backend/jobs/enqueue";
import { drainSyncJobsInBackground } from "@/backend/jobs/drain";
import { createTrackerRepo } from "@/backend/repositories/tracker.repo";
import { requireUser } from "@/backend/services/session";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** POST /api/integrations/anilist/sync — manual "Sync now". */
export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  const db = getDb();
  const connection = await createTrackerRepo(db).find(user.id, "ANILIST");
  if (!connection || connection.revoked) {
    return fail(409, "Connect AniList before syncing.", { code: "ANILIST_NOT_CONNECTED" });
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    /* empty body is fine — a full sync */
  }
  const parsed = anilistSyncRequestSchema.safeParse(body);
  if (!parsed.success) return fail(422, "Invalid sync request.");

  try {
    const jobId = parsed.data.providerId
      ? await enqueueCompletionSync(db, {
          userId: user.id,
          animeId: parsed.data.providerId,
          episodeNumber: 0,
          completionEventId: null,
        })
      : await enqueueFullSync(db, user.id);

    void drainSyncJobsInBackground(db);
    return ok({ queued: true, jobId });
  } catch (err) {
    return errorResponse(err);
  }
}
