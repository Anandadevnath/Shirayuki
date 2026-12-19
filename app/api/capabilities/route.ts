import { NextResponse } from "next/server";
import { getPublicCapabilities } from "@/backend/config/capabilities";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(getPublicCapabilities(), {
    headers: { "Cache-Control": "no-store" },
  });
}
