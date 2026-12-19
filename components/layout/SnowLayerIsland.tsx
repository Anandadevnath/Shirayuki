"use client";

import dynamic from "next/dynamic";

export const SnowLayerIsland = dynamic(
  () => import("./SnowLayer").then((m) => m.SnowLayer),
  { ssr: false },
);
