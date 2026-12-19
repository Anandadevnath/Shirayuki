import type { Metadata } from "next";
import { PageHeader } from "@/components/common/SectionHeader";
import { WatchlistClient } from "./WatchlistClient";

export const metadata: Metadata = {
  title: "Watchlist · Continue Watching",
  description: "Pick up where you left off.",
};

export default function WatchlistPage() {
  return (
    <div className="flex flex-col gap-[var(--space-header)]">
      <PageHeader title="Watchlist" />
      <WatchlistClient />
    </div>
  );
}
