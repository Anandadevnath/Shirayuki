/**
 * Password reset — request + confirm. Both are GATED behind optional email
 * delivery: when it is unconfigured the request returns a 503 disabled state so
 * the UI shows "email delivery not configured" instead of a dead form (§3).
 */

import { NextRequest } from "next/server";
import { resetRequestSchema, resetConfirmSchema } from "@/backend/schemas";
import { createAuthService } from "@/backend/modules/auth/auth.service";
import { createAuthRepo } from "@/backend/repositories/auth.repo";
import { AUTH_RATE_LIMITS } from "@/backend/modules/auth/auth.policy";
import { checkRateLimit, clientKey } from "@/lib/api/rate-limit";
import { buildResetEmail, getMailer, isEmailDeliveryConfigured } from "@/backend/modules/auth/mailer";
import { errorResponse, fail, ok, requireDb, getDb, disabled } from "@/backend/services/http";

export const runtime = "nodejs";

function baseUrl(req: NextRequest): string {
  const envUrl = process.env.APP_URL ?? process.env.NEXTAUTH_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  return new URL(req.url).origin;
}

/** POST /api/auth/reset — request a reset email. */
export async function POST(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  if (!isEmailDeliveryConfigured()) return disabled("Password reset", "EMAIL_NOT_CONFIGURED");

  const rl = await checkRateLimit(clientKey(req, "auth:reset:request"), AUTH_RATE_LIMITS.resetRequest);
  if (!rl.allowed) return fail(429, "Too many reset requests. Try again later.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const parsed = resetRequestSchema.safeParse(body);
  if (!parsed.success) return fail(422, "Enter a valid email address.");

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    const result = await service.requestPasswordReset(parsed.data.email);
    if (result) {
      const url = `${baseUrl(req)}/settings?tab=security&reset=${encodeURIComponent(result.token)}`;
      await getMailer().send(buildResetEmail(parsed.data.email, url));
    }
    // Same response whether or not the email exists (no enumeration).
    return ok({ sent: true });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PUT /api/auth/reset — confirm with a token and set a new password. */
export async function PUT(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;

  const rl = await checkRateLimit(clientKey(req, "auth:reset:confirm"), AUTH_RATE_LIMITS.resetConfirm);
  if (!rl.allowed) return fail(429, "Too many attempts. Try again later.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const parsed = resetConfirmSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid reset request.");

  try {
    const service = createAuthService({ repo: createAuthRepo(getDb()) });
    await service.confirmPasswordReset(parsed.data.token, parsed.data.newPassword);
    return ok({ reset: true });
  } catch (err) {
    return errorResponse(err);
  }
}
