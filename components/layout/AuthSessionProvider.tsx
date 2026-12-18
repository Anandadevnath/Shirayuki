"use client";

/**
 * Client wrapper for Auth.js's SessionProvider so the root layout can stay a
 * SYNC server component (making it async/auth()-reading would force every route
 * dynamic and break the home page's ISR).
 *
 * `refetchOnWindowFocus={false}` avoids a session request on every tab focus;
 * the settings UI calls `update()` explicitly after a profile change.
 */

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
      {children}
    </SessionProvider>
  );
}
