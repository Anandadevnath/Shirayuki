import { auth } from "@/lib/auth";
import { getSessionEpoch } from "../modules/auth/session-epoch";
import { isDbConfigured } from "@/lib/db";

interface ResolvedUser {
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

export async function requireUser(opts: { checkEpoch?: boolean } = {}): Promise<ResolvedUser> {
  if (!isDbConfigured()) throw new UnauthenticatedError("Auth is not configured.");
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) throw new UnauthenticatedError();
  const sessionUser = session!.user as { id: string; email?: string | null; epoch?: number };

  if (opts.checkEpoch !== false) {
    const tokenEpoch = sessionUser.epoch;
    const currentEpoch = await getSessionEpoch(userId);
    if (typeof tokenEpoch === "number" && tokenEpoch !== currentEpoch) {
      throw new UnauthenticatedError("Your session expired. Sign in again.");
    }
  }

  return { id: userId, email: sessionUser.email ?? null };
}

export async function getOptionalUser(): Promise<ResolvedUser | null> {
  if (!isDbConfigured()) return null;
  try {
    return await requireUser();
  } catch {
    return null;
  }
}
