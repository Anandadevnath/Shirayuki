/**
 * Session invalidation ("invalidate other sessions on password change").
 *
 * JWT sessions are stateless, so we need a server-side revocation signal. Each
 * user has a `sessionEpoch` on their `Session` rows / account; the JWT carries a
 * snapshot. On a password change we bump the epoch, so any JWT whose epoch is
 * older than the stored one is rejected by `requireUser()`.
 *
 * The epoch is stored in a dedicated column. Because we use JWT sessions, we
 * keep the current epoch on the User row via the Session table's max, but to
 * keep it O(1) we also cache it in a single row per user. This module owns that
 * read/write; the auth callback and requireUser() both call it.
 */

import { getDb } from "@/lib/db";

export const SESSION_EPOCH_CLAIM = "__epoch";

/** Read the user's current session epoch (0 when unset/absent). */
export async function getSessionEpoch(userId: string): Promise<number> {
  const db = getDb();
  const row = await db.user.findUnique({ where: { id: userId }, select: { sessionEpoch: true } });
  return row?.sessionEpoch ?? 0;
}

/** Bump the epoch, invalidating every JWT minted before now. */
export async function bumpSessionEpoch(userId: string): Promise<number> {
  const db = getDb();
  const updated = await db.user.update({
    where: { id: userId },
    data: { sessionEpoch: { increment: 1 } },
    select: { sessionEpoch: true },
  });
  return updated.sessionEpoch;
}

/**
 * Called at sign-in: returns the epoch to stamp into the JWT WITHOUT bumping.
 * (Signing in on a new device must not invalidate the others.)
 */
export async function markSessionEpoch(userId: string): Promise<number> {
  return getSessionEpoch(userId);
}
