"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getProgress } from "@/lib/progress/local";
import { usePrefs } from "@/lib/stores/prefs";

export function WatchRedirectClient({
  animeId,
  episodeIds,
}: {
  animeId: string;
  episodeIds: string[];
}) {
  const router = useRouter();

  useEffect(() => {
    const saved = usePrefs.getState().resume ? getProgress(animeId) : null;
    let target = episodeIds[0];
    if (saved) {
      const savedIdx = episodeIds.indexOf(saved.episodeId);
      if (savedIdx >= 0 && savedIdx + 1 < episodeIds.length) {
        target = episodeIds[savedIdx + 1];
      } else {
        target = saved.episodeId;
      }
    }
    router.replace(`/watch/${animeId}/${encodeURIComponent(target)}`);
  }, [animeId, episodeIds, router]);

  return (
    <div className="grid place-items-center gap-3 py-24 text-center">
      <Loader2 className="size-6 animate-spin text-frost" />
      <p className="text-sm text-muted">Loading…</p>
    </div>
  );
}
