"use client";

/**
 * Seeds the client tracking layer with whether this visitor is signed in AND
 * tracking is enabled.
 *
 * The root layout stays a SYNC server component (making it `async` and calling
 * auth() would force every route dynamic and break the home page's ISR), so the
 * flag is resolved here from the AuthSessionProvider's session + one capabilities
 * probe. Renders nothing and never blocks — tracking stays off until it resolves.
 */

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
