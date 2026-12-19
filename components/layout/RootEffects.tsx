"use client";

import { usePathname } from "next/navigation";
import { SnowLayerIsland } from "@/components/layout/SnowLayerIsland";

export function RootEffects() {
  const pathname = usePathname() ?? "";
  const isWatch = pathname.startsWith("/watch/");
  if (isWatch) return null;
  return <SnowLayerIsland />;
}
