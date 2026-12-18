/**
 * Session resolution — the ONE place route handlers learn "who is calling".
 *
 * `requireUser()` reads the Auth.js session server-side and returns the user id,
 * checking the JWT's epoch still matches the stored epoch (so a password change
 * invalidates older tokens). A route NEVER accepts a user id from the request.
 *
 * Routes should `export const runtime = "nodejs"`.
 */

import { auth } from "@/lib/auth";
import { getSessionEpoch } from "../modules/auth/session-epoch";
import { isDbConfigured } from "@/lib/db";

export interface ResolvedUser {
  id: string;
  email: string | null;
}

export class UnauthenticatedError extends Error {
  readonly code = "UNAUTHENTICATED";
  constructor(message = "Sign in to continue.") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

/**
 * Resolve the current user or throw UnauthenticatedError.
 * @param opts.checkEpoch set false to skip the epoch check (e.g. while issuing a
 *        new session during sign-in).
 */
export async function requireUser(opts: { checkEpoch?: boolean } = {}): Promise<ResolvedUser> {
  if (!isDbConfigured()) throw new UnauthenticatedError("Auth is not configured.");
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new UnauthenticatedError();
  const sessionUser = session!.user as { id: string; email?: string | null; epoch?: number };

  if (opts.checkEpoch !== false) {
    const tokenEpoch = sessionUser.epoch;
    // A token with no epoch claim is treated as epoch 0.
    const currentEpoch = await getSessionEpoch(userId);
    if (typeof tokenEpoch === "number" && tokenEpoch !== currentEpoch) {
      throw new UnauthenticatedError("Your session expired. Sign in again.");
    }
  }

  return { id: userId, email: sessionUser.email ?? null };
}

/** Non-throwing variant for optional-auth reads (e.g. public settings panel). */
export async function getOptionalUser(): Promise<ResolvedUser | null> {
  if (!isDbConfigured()) return null;
  try {
    return await requireUser();
  } catch {
    return null;
  }
}
