"use client";

import dynamic from "next/dynamic";

export const PlayerLoader = dynamic(
  () => import("./Player").then((m) => m.Player),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-video w-full rounded-t-md bg-surface-2 shimmer-loop" aria-hidden />
    ),
  },
);
