import { NextRequest } from "next/server";
import { malConfirmSchema } from "@/backend/schemas";
import { confirmMapping } from "@/backend/modules/integrations/myanimelist/mal.mapping.service";
import { requireUser } from "@/backend/services/session";
import { errorResponse, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/**
 * POST /api/integrations/myanimelist/map — confirm a candidate mapping.
 * A conflicting verified malId surfaces as 409 (MAPPING_CONFLICT).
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
  const parsed = malConfirmSchema.safeParse(body);
  if (!parsed.success) return ok({ error: parsed.error.issues[0]?.message }, { status: 422 });

  try {
    const mapping = await confirmMapping(getDb(), parsed.data.providerId, parsed.data.malId);
    return ok({ providerId: mapping.providerId, malId: mapping.malId, status: mapping.status });
  } catch (err) {
    return errorResponse(err);
  }
}
