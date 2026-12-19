"use client";

import { useSession } from "next-auth/react";

interface SessionUser {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
}

type SessionStatus = "loading" | "signed-in" | "signed-out";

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
