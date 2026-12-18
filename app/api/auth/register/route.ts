import { NextRequest } from "next/server";
import { registerSchema } from "@/backend/schemas";
import { createAuthService } from "@/backend/modules/auth/auth.service";
import { createAuthRepo } from "@/backend/repositories/auth.repo";
import { AUTH_RATE_LIMITS } from "@/backend/modules/auth/auth.policy";
import { checkRateLimit, clientKey } from "@/lib/api/rate-limit";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;

  // Per-IP registration limit — blunts bulk account creation.
  const rl = await checkRateLimit(clientKey(req, "auth:register"), AUTH_RATE_LIMITS.register);
  if (!rl.allowed) {
    return fail(429, "Too many registration attempts. Try again later.", {
      retryAfterSeconds: rl.retryAfterSeconds,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(422, parsed.error.issues[0]?.message ?? "Invalid registration details.");
  }

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    const { userId } = await service.register(parsed.data);
    // NOTE: does not auto-sign-in; the client then calls signIn(). This keeps
    // the auth flow in one place (Auth.js) and the register route idempotent.
    return ok({ userId }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
