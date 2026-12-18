import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/SectionHeader";
import { SettingsBoard } from "@/components/settings/SettingsBoard";

export const metadata: Metadata = {
  title: "Settings · Account, Playback & Sync",
  description: "Manage your account, playback preferences, watch tracking and AniList sync.",
  robots: { index: false },
};

/**
 * /settings — a thin client shell (like /watchlist). The server cannot know the
 * session or the user's settings without a DB round-trip that would force this
 * route dynamic; the client island reads `/api/capabilities` + the settings API
 * and renders explicit disabled states when the backend is absent.
 *
 * One H1 (PageHeader). No dead controls: every control either persists or is
 * shown disabled with a reason.
 */
export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-header)]">
      <PageHeader title="Settings" />
      {/* useSearchParams requires a Suspense boundary in Next 15. */}
      <Suspense fallback={<div className="skeleton h-64 rounded-[var(--radius-lg)]" />}>
        <SettingsBoard />
      </Suspense>
    </div>
  );
}
