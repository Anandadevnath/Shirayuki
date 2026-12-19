import { NextResponse } from "next/server";
import { DatabaseNotConfiguredError, isDbConfigured } from "@/lib/db";
import { UnauthenticatedError } from "./session";
import { getDb } from "@/lib/db";

type Json = Record<string, unknown>;

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export function fail(status: number, error: string, extra?: Json): NextResponse {
  return NextResponse.json({ error, ...extra }, { status });
}

export function disabled(feature: string, code = "NOT_CONFIGURED"): NextResponse {
  return NextResponse.json(
    { error: `${feature} is not configured on this deployment.`, code, disabled: true },
    { status: 503 },
  );
}

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof UnauthenticatedError) return fail(401, err.message, { code: err.code });
  if (err instanceof DatabaseNotConfiguredError) return disabled("This feature", "DB_NOT_CONFIGURED");

  const code = (err as { code?: string }).code;
  const message = err instanceof Error ? err.message : "Unexpected error.";
  switch (code) {
    case "EMAIL_TAKEN":
      return fail(409, message, { code });
    case "USERNAME_TAKEN":
      return fail(409, message, { code });
    case "WEAK_PASSWORD":
      return fail(422, message, { code });
    case "INVALID_CREDENTIALS":
      return fail(401, message, { code });
    case "MAPPING_CONFLICT":
      return fail(409, message, { code });
    case "EMAIL_NOT_CONFIGURED":
      return disabled("Email delivery", "EMAIL_NOT_CONFIGURED");
    case "TOKEN_ENCRYPTION_UNAVAILABLE":
      return disabled("AniList sync", "TOKEN_ENCRYPTION_UNAVAILABLE");
    default:
      return fail(500, "Something went wrong.");
  }
}

export function requireDb(): NextResponse | null {
  return isDbConfigured() ? null : disabled("Accounts and sync", "DB_NOT_CONFIGURED");
}

export { getDb };
