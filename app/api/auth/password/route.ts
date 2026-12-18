import { NextRequest } from "next/server";
import { passwordChangeSchema } from "@/backend/schemas";
import { createAuthService } from "@/backend/modules/auth/auth.service";
import { createAuthRepo } from "@/backend/repositories/auth.repo";
import { requireUser } from "@/backend/services/session";
import { bumpSessionEpoch } from "@/backend/modules/auth/session-epoch";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;

  let userId: string;
  try {
    ({ id: userId } = await requireUser());
  } catch (err) {
    return errorResponse(err);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return fail(422, parsed.error.issues[0]?.message ?? "Invalid password details.");
  }

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    await service.changePassword(userId, parsed.data.currentPassword, parsed.data.newPassword);
    // Invalidate every other JWT for this user; the caller must re-authenticate.
    await bumpSessionEpoch(userId);
    return ok({ changed: true, reauthRequired: true });
  } catch (err) {
    return errorResponse(err);
  }
}
