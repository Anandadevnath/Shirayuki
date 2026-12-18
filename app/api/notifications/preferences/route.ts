import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser } from "@/backend/services/session";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

const patchSchema = z
  .object({
    browserEnabled: z.boolean().optional(),
    newEpisodes: z.boolean().optional(),
    syncErrors: z.boolean().optional(),
  })
  .strict();

/** GET /api/notifications/preferences */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const row = await getDb().notificationPreference.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
    });
    return ok({
      browserEnabled: row.browserEnabled,
      newEpisodes: row.newEpisodes,
      syncErrors: row.syncErrors,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PATCH /api/notifications/preferences */
export async function PATCH(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return fail(422, "Invalid notification preferences.");

  try {
    const row = await getDb().notificationPreference.upsert({
      where: { userId: user.id },
      update: parsed.data,
      create: { userId: user.id, ...parsed.data },
    });
    return ok({ browserEnabled: row.browserEnabled, newEpisodes: row.newEpisodes, syncErrors: row.syncErrors });
  } catch (err) {
    return errorResponse(err);
  }
}
