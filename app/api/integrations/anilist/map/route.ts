import { NextRequest } from "next/server";
import { anilistConfirmSchema } from "@/backend/schemas";
import { confirmMapping } from "@/backend/modules/integrations/anilist/anilist.mapping.service";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/**
 * POST /api/integrations/anilist/map — confirm a candidate mapping.
 * A conflicting verified AniList id surfaces as 409 (MAPPING_CONFLICT).
 */
export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  try {
    await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(new Error("Invalid JSON body."));
  }
  const parsed = anilistConfirmSchema.safeParse(body);
  if (!parsed.success) return ok({ error: parsed.error.issues[0]?.message }, { status: 422 });

  try {
    const mapping = await confirmMapping(getDb(), parsed.data.providerId, parsed.data.anilistId);
    return ok({ providerId: mapping.providerId, anilistId: mapping.anilistId, status: mapping.status });
  } catch (err) {
    return errorResponse(err);
  }
}
