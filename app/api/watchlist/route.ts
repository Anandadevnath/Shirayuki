import { NextRequest } from "next/server";
import { watchlistUpsertSchema, watchlistStatusSchema } from "@/backend/schemas";
import { createWatchlistService } from "@/backend/modules/watchlist/watchlist.service";
import { createWatchlistRepo } from "@/backend/repositories/watchlist.repo";
import { requireUser } from "@/backend/services/session";
import { syncBookmarkToAniList } from "@/backend/modules/integrations/anilist/anilist.bookmark.job";
import { syncBookmarkToMal } from "@/backend/modules/integrations/myanimelist/mal.bookmark.job";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }

  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status");
  const search = url.searchParams.get("q")?.trim().toLowerCase();
  const status = statusParam ? watchlistStatusSchema.safeParse(statusParam.toUpperCase()) : null;

  try {
    const service = createWatchlistService(createWatchlistRepo(getDb()));
    let items = await service.list(user.id, status?.success ? { status: status.data } : undefined);
    if (search) items = items.filter((i) => i.title.toLowerCase().includes(search));
    return ok({ items });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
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
  const parsed = watchlistUpsertSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid watchlist entry.");

  try {
    const service = createWatchlistService(createWatchlistRepo(getDb()));
    const item = await service.upsertManual(user.id, parsed.data);
    // Off-response-path: bookmarking an anime with a linked tracker resolves a
    // mapping and pushes it, so "bookmark → Sync now" just works for BOTH
    // AniList and MyAnimeList. Each is a no-op unless that provider is linked.
    const bookmark = { animeId: item.animeId, title: item.title, type: item.type };
    void syncBookmarkToAniList(getDb(), user.id, bookmark).catch(() => {});
    void syncBookmarkToMal(getDb(), user.id, bookmark).catch(() => {});
    return ok(item, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
