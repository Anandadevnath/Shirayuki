import { requireUser } from "@/backend/services/session";
import { requireDb, ok, errorResponse, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

/** GET /api/integrations/anilist/sync/history — recent sync audit events. */
export async function GET() {
  const guard = requireDb();
  if (guard) return guard;
  try {
    const user = await requireUser();
    const events = await getDb().syncEvent.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, operation: true, ok: true, detail: true, createdAt: true },
    });
    return ok({
      events: events.map((e) => ({
        id: e.id,
        operation: e.operation,
        ok: e.ok,
        detail: e.detail,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}
