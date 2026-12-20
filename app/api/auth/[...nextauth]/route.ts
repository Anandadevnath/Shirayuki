import { NextRequest, NextResponse } from "next/server";
import { handlers } from "@/lib/auth";
import { AUTH_RATE_LIMITS, normalizeEmail } from "@/backend/modules/auth/auth.policy";
import { checkRateLimit, clientKey, hashKey } from "@/lib/api/rate-limit";

export const runtime = "nodejs";

export const { GET } = handlers;

export async function POST(req: NextRequest) {
  if (new URL(req.url).pathname.endsWith("/callback/credentials")) {
    const byIp = await checkRateLimit(clientKey(req, "auth:signin"), AUTH_RATE_LIMITS.signIn);
    let blocked = !byIp.allowed;
    let retry = byIp.retryAfterSeconds;
    if (!blocked) {
      const email = await req
        .clone()
        .formData()
        .then((f) => f.get("email"))
        .catch(() => null);
      if (typeof email === "string" && email) {
        const byEmail = await checkRateLimit(
          `auth:signin-email:${hashKey(normalizeEmail(email))}`,
          AUTH_RATE_LIMITS.signIn,
        );
        blocked = !byEmail.allowed;
        retry = byEmail.retryAfterSeconds;
      }
    }
    if (blocked) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(retry) } },
      );
    }
  }
  return handlers.POST(req);
}
