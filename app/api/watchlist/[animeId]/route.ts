import { NextRequest } from "next/server";
import { watchlistPatchSchema } from "@/backend/schemas";
import { createWatchlistService } from "@/backend/modules/watchlist/watchlist.service";
import { createWatchlistRepo } from "@/backend/repositories/watchlist.repo";
import { requireUser } from "@/backend/services/session";
import { syncBookmarkToAniList } from "@/backend/modules/integrations/anilist/anilist.bookmark.job";
import { syncBookmarkToMal } from "@/backend/modules/integrations/myanimelist/mal.bookmark.job";
import { errorResponse, fail, ok, requireDb, getDb } from "@/backend/services/http";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ animeId: string }> }) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }
  const { animeId } = await ctx.params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "Invalid JSON body.");
  }
  const parsed = watchlistPatchSchema.safeParse(body);
  if (!parsed.success) return fail(422, parsed.error.issues[0]?.message ?? "Invalid watchlist patch.");

  try {
    const service = createWatchlistService(createWatchlistRepo(getDb()));
    const updated = await service.patch(user.id, decodeURIComponent(animeId), parsed.data);
    // Setting a status is the "bookmark" action: resolve + push to every linked
    // tracker. Only when a status was actually set — a bare watchedEpisodes patch
    // is not a bookmark and shouldn't trigger a mapping search.
    if (parsed.data.status !== undefined) {
      const bookmark = { animeId: updated.animeId, title: updated.title, type: updated.type };
      void syncBookmarkToAniList(getDb(), user.id, bookmark).catch(() => {});
      void syncBookmarkToMal(getDb(), user.id, bookmark).catch(() => {});
    }
    return ok(updated);
  } catch (err) {
    if ((err as { code?: string }).code === "WATCHLIST_NOT_FOUND") {
      return fail(404, "That title is not in your watchlist.");
    }
    return errorResponse(err);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ animeId: string }> }) {
  const guard = requireDb();
  if (guard) return guard;
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    return errorResponse(err);
  }
  const { animeId } = await ctx.params;
  try {
    const service = createWatchlistService(createWatchlistRepo(getDb()));
    const removed = await service.remove(user.id, decodeURIComponent(animeId));
    return ok({ removed });
  } catch (err) {
    return errorResponse(err);
  }
}
