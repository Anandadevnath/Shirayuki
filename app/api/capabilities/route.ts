/**
 * Public capability probe. The settings UI reads this to render explicit
 * "not configured" states instead of forms that silently fail (§3, §11).
 * Never returns secret values — booleans only.
 */

import { NextResponse } from "next/server";
import { getPublicCapabilities } from "@/backend/config/capabilities";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(getPublicCapabilities(), {
    headers: { "Cache-Control": "no-store" },
  });
}
