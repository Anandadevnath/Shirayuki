"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { setTrackingContext } from "@/lib/tracking/client";

export function TrackingProvider() {
  const { status } = useSession();
  const [capsReady, setCapsReady] = useState(false);
  const [trackingAvailable, setTrackingAvailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/capabilities", { cache: "no-store" });
        const caps = res.ok ? ((await res.json()) as { database?: boolean; auth?: boolean }) : null;
        if (!cancelled) setTrackingAvailable(Boolean(caps?.database) && Boolean(caps?.auth));
      } catch {
        if (!cancelled) setTrackingAvailable(false);
      } finally {
        if (!cancelled) setCapsReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setTrackingContext({ enabled: status === "authenticated" && capsReady && trackingAvailable });
  }, [status, capsReady, trackingAvailable]);

  return null;
}
