"use client";

/**
 * Reads the current Auth.js session for presentational chrome (Nav account
 * affordance). Backed by the SessionProvider mounted in `AuthSessionProvider`
 * so it stays live after `update()` (e.g. a profile edit) without extra
 * network probes.
 *
 * Returns `{ status, user }`:
 *   · "loading"     — session still resolving (render the signed-out affordance)
 *   · "signed-in" / "signed-out"
 */

import { useSession } from "next-auth/react";

export interface SessionUser {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
}

export type SessionStatus = "loading" | "signed-in" | "signed-out";

export function useSessionUser(): { status: SessionStatus; user: SessionUser | null } {
  const { data, status } = useSession();
  const u = data?.user;
  if (status === "loading") return { status: "loading", user: null };
  if (status === "authenticated" && u) {
    return {
      status: "signed-in",
      user: {
        id: String(u.id ?? ""),
        email: u.email ?? null,
        name: u.name ?? null,
        image: u.image ?? null,
      },
    };
  }
  return { status: "signed-out", user: null };
}
