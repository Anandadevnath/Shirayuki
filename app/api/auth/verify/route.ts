/**
 * Email verification — send + confirm. Gated behind optional email delivery
 * exactly like password reset (§3).
 */

import { NextRequest } from "next/server";
import { createAuthService } from "@/backend/modules/auth/auth.service";
import { createAuthRepo } from "@/backend/repositories/auth.repo";
import { requireUser } from "@/backend/services/session";
import { buildVerificationEmail, getMailer, isEmailDeliveryConfigured } from "@/backend/modules/auth/mailer";
import { errorResponse, fail, ok, requireDb, getDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

function baseUrl(req: NextRequest): string {
  return (process.env.APP_URL ?? process.env.NEXTAUTH_URL ?? new URL(req.url).origin).replace(/\/$/, "");
}

/** POST — (re)send a verification email to the signed-in user. */
export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  if (!isEmailDeliveryConfigured()) return disabled("Email verification", "EMAIL_NOT_CONFIGURED");

  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }
  if (!user.email) return fail(422, "Your account has no email address.");

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    const { token } = await service.requestEmailVerification(user.id);
    const url = `${baseUrl(req)}/settings?tab=security&verify=${encodeURIComponent(token)}`;
    await getMailer().send(buildVerificationEmail(user.email, url));
    return ok({ sent: true });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PUT — confirm a verification token. */
export async function PUT(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;

  let body: { token?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const token = typeof body.token === "string" ? body.token : "";
  if (!token) return fail(422, "Missing verification token.");

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    await service.confirmEmailVerification(token);
    return ok({ verified: true });
  } catch (err) {
    return errorResponse(err);
  }
}
