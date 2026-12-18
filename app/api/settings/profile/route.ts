import { NextRequest } from "next/server";
import { profilePatchSchema } from "@/backend/schemas";
import { createSettingsService } from "@/backend/modules/settings/settings.service";
import { createSettingsRepo } from "@/backend/repositories/settings.repo";
import { requireUser } from "@/backend/services/session";
import { serializeUser } from "@/backend/schemas/serialize";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const row = await getDb().user.findUnique({
      where: { id: user.id },
      select: {
        id: true, email: true, emailVerified: true, name: true, image: true,
        passwordHash: true, createdAt: true,
      },
    });
    if (!row) return fail(404, "Account not found.");
    const service = createSettingsService(createSettingsRepo(getDb()));
    return ok({ user: serializeUser(row), settings: await service.get(user.id) });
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
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid profile.");

  try {
    const db = getDb();
    // Username uniqueness is a friendly pre-check; the unique constraint is the
    // real arbiter (a concurrent claim would throw P2002 → USERNAME_TAKEN).
    if (parsed.data.username) {
      const taken = await db.userSettings.findFirst({
        where: { username: parsed.data.username, NOT: { userId: user.id } },
        select: { userId: true },
      });
      if (taken) return fail(409, "That username is already taken.", { code: "USERNAME_TAKEN" });
    }
    const service = createSettingsService(createSettingsRepo(db));
    const { settings } = await service.updateProfile(user.id, parsed.data);
    // Keep the auth display fields roughly in sync (name/image).
    if (parsed.data.displayName !== undefined || parsed.data.avatarUrl !== undefined) {
      await db.user.update({
        where: { id: user.id },
        data: {
          ...(parsed.data.displayName !== undefined ? { name: parsed.data.displayName } : {}),
          ...(parsed.data.avatarUrl !== undefined ? { image: parsed.data.avatarUrl || null } : {}),
        },
      });
    }
    return ok(settings);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "P2002") return fail(409, "That username is already taken.", { code: "USERNAME_TAKEN" });
    return errorResponse(err);
  }
}
