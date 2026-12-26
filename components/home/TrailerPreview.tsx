"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils/cn";

const HOVER_DELAY_MS = 700;

export function TrailerPreview({ animeId }: { animeId: string }) {
  const [youtubeId, setYoutubeId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/trailer?id=${encodeURIComponent(animeId)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((d: { youtubeId: string | null }) =>
          setYoutubeId(d.youtubeId && /^[\w-]{11}$/.test(d.youtubeId) ? encodeURIComponent(d.youtubeId) : null),
        )
        .catch(() => {});
    }, HOVER_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [animeId]);

  if (!youtubeId) return null;

  return (
    <iframe
      aria-hidden
      tabIndex={-1}
      title="Trailer preview"
      src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&playlist=${youtubeId}&rel=0&disablekb=1`}
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
      onLoad={() => setLoaded(true)}
      className={cn(
        "pointer-events-none absolute left-1/2 top-0 aspect-video h-full max-w-none -translate-x-1/2 border-0 transition-opacity duration-500",
        loaded ? "opacity-100 delay-700" : "opacity-0",
      )}
    />
  );
}
