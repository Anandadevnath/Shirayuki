"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useReducedMotionSSR } from "@/lib/utils/useReducedMotion";
import { PlayerToolbar } from "@/components/watch/PlayerToolbar";
import { ReportDialog } from "@/components/watch/ReportDialog";

interface WatchStageProps {
  anime: {
    id: string;
    title: string;
    poster: string | null;
    type: string | null;
    totalEpisodes: number | null;
  };
  prevHref: string | null;
  nextHref: string | null;
  skipAvailable: { intro: boolean; outro: boolean };
  report: {
    episodeId: string | null;
    episodeNumber: number | null;
    server: string | null;
    audio: "sub" | "dub";
  };
  player: ReactNode;
  metaContent: ReactNode;
  sidebar: ReactNode;
}

export function WatchStage({
  anime, prevHref, nextHref, skipAvailable, report, player, metaContent, sidebar,
}: WatchStageProps) {
  const [expanded, setExpanded] = useState(false);
  const [focus, setFocus] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const reduced = useReducedMotionSSR();

  const exitFocus = useCallback(() => setFocus(false), []);

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocus(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [focus]);

  const gridCols = expanded ? "lg:grid-cols-1" : "lg:grid-cols-[1fr_360px]";

  const toolbar = (
    <PlayerToolbar
      anime={anime}
      prevHref={prevHref}
      nextHref={nextHref}
      skipAvailable={skipAvailable}
      onReport={() => setReportOpen(true)}
      expanded={expanded}
      onToggleExpand={() => setExpanded((v) => !v)}
      focus={focus}
      onToggleFocus={() => setFocus((v) => !v)}
    />
  );

  return (
    <div className={cn("relative", focus && "z-50")}>
      {focus && (
        <div
          className={cn(
            "fixed inset-0 z-[-1] bg-base/85 backdrop-blur-sm",
            !reduced && "transition-opacity duration-300",
          )}
          aria-hidden
          onClick={exitFocus}
        />
      )}

      <div className={cn("grid items-stretch gap-6", gridCols, focus && "relative px-2 py-6 sm:px-6")}>
        <div className="flex min-w-0 flex-col gap-3">
          {focus && (
            <button
              type="button"
              onClick={exitFocus}
              className="press self-end inline-flex items-center gap-1.5 rounded-[var(--radius-btn)] glass px-3 py-1.5 text-caption text-snow"
            >
              <X className="size-3.5" /> Exit focus
            </button>
          )}

          {player}

          <div className="laser-frame laser-live glass watch-glass relative flex min-w-0 flex-col overflow-hidden rounded-md">
            <div className="border-b border-white/10 px-5 py-3.5 sm:px-6">{toolbar}</div>
            {metaContent}
          </div>
        </div>

        {!expanded && sidebar}
      </div>

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        context={{ animeId: anime.id, ...report }}
      />
    </div>
  );
}
