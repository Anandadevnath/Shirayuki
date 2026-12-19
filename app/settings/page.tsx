import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/common/SectionHeader";
import { SettingsBoard } from "@/components/settings/SettingsBoard";

export const metadata: Metadata = {
  title: "Settings · Account, Playback & Sync",
  description: "Manage your account, playback preferences, watch tracking and AniList sync.",
  robots: { index: false },
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-[var(--space-header)]">
      <PageHeader title="Settings" />
      <Suspense fallback={<div className="skeleton h-64 rounded-[var(--radius-lg)]" />}>
        <SettingsBoard />
      </Suspense>
    </div>
  );
}
