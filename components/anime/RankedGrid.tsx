"use client";

import { useEffect } from "react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { AnimeCard } from "./AnimeCard";
import { cn } from "@/lib/utils/cn";
import { useGridColumns } from "@/lib/utils/useGridColumns";

export function RankedGrid({
  items,
  visibleRows,
  expanded = false,
  initialCount,
  onVisibleCountChange,
}: {
  items: AnimeCardModel[];
  visibleRows?: number;
  expanded?: boolean;
  initialCount?: number;
  onVisibleCountChange?: (count: number) => void;
}) {
  const { ref, columns } = useGridColumns(7);
  const cap = !expanded && typeof visibleRows === "number" ? columns * visibleRows : undefined;
  const shown =
    cap != null
      ? items.slice(0, cap)
      : typeof initialCount === "number"
        ? items.slice(0, initialCount)
        : items;

  useEffect(() => {
    onVisibleCountChange?.(shown.length);
  }, [shown.length, onVisibleCountChange]);

  return (
    <div
      ref={ref}
      className={cn(
        "grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7",
      )}
    >
      {shown.map((a, i) => {
        const rank = typeof a.rank === "number" ? a.rank : i + 1;
        return (
          <AnimeCard
            key={`${a.id}-${i}`}
            anime={a}
            topLeftBadge={
              <span className="font-display rounded-[0.5rem] bg-base/80 px-1.5 py-0.5 text-[11px] font-bold leading-none text-snow tabular-nums ring-1 ring-white/10 backdrop-blur-sm">
                #{rank}
              </span>
            }
            revealRowClassName="flex-nowrap [&>span]:shrink-0 [&>span]:whitespace-nowrap"
          />
        );
      })}
    </div>
  );
}
