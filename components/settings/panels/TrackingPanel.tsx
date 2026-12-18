"use client";

import type { SettingsContext } from "../SettingsBoard";
import { Panel, ToggleRow, Field, Select, DisabledNotice } from "../primitives";

export function TrackingPanel({ ctx }: { ctx: SettingsContext }) {
  if (!ctx.signedIn || !ctx.settings) {
    return (
      <DisabledNotice>
        Sign in to store your watch history in the cloud. Until then, progress is
        saved in this browser only.
      </DisabledNotice>
    );
  }
  const t = ctx.settings.tracking;

  return (
    <Panel
      title="Watch tracking"
      description="Cloud history and resume across devices. Local progress is still saved first, so nothing is lost if you go offline."
    >
      <div className="divide-y divide-line/40">
        <ToggleRow
          id="trackingEnabled"
          label="Cloud watch tracking"
          description="Mirror your watch progress and completions to your account."
          checked={t.trackingEnabled}
          onChange={(v) => void ctx.saveSettings({ trackingEnabled: v })}
        />
        <ToggleRow
          id="autoManageWatchlist"
          label="Automatically manage my watchlist"
          description="Add titles you start watching and mark them completed when you finish every episode."
          checked={t.autoManageWatchlist}
          onChange={(v) => void ctx.saveSettings({ autoManageWatchlist: v })}
        />
        <ToggleRow
          id="autoRemoveCompleted"
          label="Remove finished titles from continue-watching"
          checked={t.autoRemoveCompleted}
          onChange={(v) => void ctx.saveSettings({ autoRemoveCompleted: v })}
        />
      </div>
      <div className="mt-5 max-w-xs">
        <Field
          label="Mark an episode watched at"
          htmlFor="completionThreshold"
          hint="Percentage of the episode before it counts as finished (50–99%)."
        >
          <Select
            id="completionThreshold"
            value={String(t.completionThreshold)}
            onChange={(v) => void ctx.saveSettings({ completionThreshold: Number(v) })}
            options={[50, 60, 70, 75, 80, 85, 90, 95].map((n) => ({ value: String(n), label: `${n}%` }))}
          />
        </Field>
      </div>
    </Panel>
  );
}
