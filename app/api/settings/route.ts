import { NextRequest } from "next/server";
import { settingsPatchSchema } from "@/backend/schemas";
import { createSettingsService } from "@/backend/modules/settings/settings.service";
import { createSettingsRepo } from "@/backend/repositories/settings.repo";
import { requireUser } from "@/backend/services/session";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const service = createSettingsService(createSettingsRepo(getDb()));
    return ok(await service.get(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}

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
  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid settings.");

  try {
    const service = createSettingsService(createSettingsRepo(getDb()));
    return ok(await service.patchGeneral(user.id, parsed.data));
  } catch (err) {
    return errorResponse(err);
  }
}
