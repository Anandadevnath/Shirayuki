"use client";

import { usePathname } from "next/navigation";
import { SnowLayerIsland } from "@/components/layout/SnowLayerIsland";

/**
 * Route-gated mount for the always-on ambient layers.
 *
 * On `/watch/*` the `SnowLayer` (a 60fps canvas) is hidden. The watch page
 * is dominated by the `<video>` element, which sits inside a `bg-black`
 * container; the snow would sit behind the video and contribute nothing
 * to the user-visible pixels while still paying full RAF cost.
 *
 * (The fixed frost-glow `Ambient` backdrop was removed site-wide: a generic
 * radial-halo wash that also cost three 140px blurs on every page.)
 *
 * The condition is purely visual parity — `usePathname()` is reactive so
 * SPA navigations between browse/detail and the watch page flip the mount
 * without a full reload.
 */
export function RootEffects() {
  const pathname = usePathname() ?? "";
  const isWatch = pathname.startsWith("/watch/");
  if (isWatch) return null;
  return <SnowLayerIsland />;
}