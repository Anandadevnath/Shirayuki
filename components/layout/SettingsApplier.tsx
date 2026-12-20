"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { applySettings, applyStoredAppearance, clearAppearance } from "@/lib/settings/apply";
import type { PublicSettingsDto } from "@/backend/schemas/serialize";

export function SettingsApplier() {
  const { status } = useSession();

  useEffect(() => {
    applyStoredAppearance();
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      clearAppearance();
      return;
    }
    if (status !== "authenticated") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok || cancelled) return;
        applySettings((await res.json()) as PublicSettingsDto);
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [status]);

  return null;
}
