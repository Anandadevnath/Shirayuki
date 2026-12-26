"use client";

import { Trophy } from "lucide-react";

import { SectionTitle } from "@/components/common/SectionHeader";
import { useMemo, useState } from "react";
import type { Top10Buckets } from "@/lib/providers/types";
import { RankRow } from "./RankList";
import { TabBar, useTabIndicator } from "@/components/common/TabIndicator";
import { cn } from "@/lib/utils/cn";

const PERIODS = [
  { key: "day", label: "Today" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
] as const;

type PeriodKey = (typeof PERIODS)[number]["key"];

export function Top10Tabs({ buckets, limit }: { buckets: Top10Buckets; limit?: number }) {
  const counts = useMemo(
    () =>
      PERIODS.map((p) => ({ ...p, count: buckets[p.key]?.length ?? 0 })),
    [buckets],
  );
  const [active, setActive] = useState<PeriodKey>(
    counts.find((c) => c.count > 0)?.key ?? "day",
  );

  const items = (buckets[active] ?? []).slice(0, limit);

  const { bindTrack, bindBtn, barStyle } = useTabIndicator(active);

  return (
    <section className="laser-frame laser-live glass flex flex-col rounded-lg p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <SectionTitle icon={<Trophy className="size-5" />}>{`Top ${limit ?? 10}`}</SectionTitle>
        <div
          ref={bindTrack}
          role="tablist"
          aria-label="Top 10 period"
          className="relative flex shrink-0 items-center gap-4 text-sm font-semibold"
        >
          {counts.map((p) => (
            <button
              key={p.key}
              ref={bindBtn(p.key)}
              role="tab"
              type="button"
              aria-selected={active === p.key}
              aria-controls={`top10-panel-${p.key}`}
              tabIndex={active === p.key ? 0 : -1}
              onClick={() => setActive(p.key)}
              className={cn(
                "tap-24 relative pb-0.5 transition-colors duration-200",
                active === p.key ? "text-frost" : "text-muted hover:text-snow",
              )}
            >
              {p.label}
            </button>
          ))}
          <TabBar barStyle={barStyle} />
        </div>
      </div>
      <div
        id={`top10-panel-${active}`}
        role="tabpanel"
        aria-label={`Top 10 ${active}`}
        className="mt-3 flex flex-1 flex-col"
      >
        <div key={active} className="tab-swap flex flex-1 flex-col justify-between gap-1">
          {items.length > 0 ? (
            items.map((a) => <RankRow key={a.id} anime={a} />)
          ) : (
            <p className="py-6 text-center text-sm text-muted">
              Nothing ranked yet — check back soon.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
