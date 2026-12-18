"use client";

import type { SettingsContext } from "../SettingsBoard";
import { Panel, ToggleRow, Field, Select, DisabledNotice } from "../primitives";

export function PlaybackPanel({ ctx }: { ctx: SettingsContext }) {
  if (!ctx.signedIn || !ctx.settings) {
    return <DisabledNotice>Sign in to sync playback preferences across devices.</DisabledNotice>;
  }
  const p = ctx.settings.playback;
  const save = ctx.saveSettings;

  return (
    <Panel title="Playback" description="Defaults applied when you start an episode. Per-episode changes in the player are remembered separately.">
      <div className="divide-y divide-line/40">
        <ToggleRow id="resumePlayback" label="Resume playback" description="Start from where you left off." checked={p.resumePlayback} onChange={(v) => void save({ resumePlayback: v })} />
        <ToggleRow id="autoPlayNext" label="Auto-play next episode" checked={p.autoPlayNext} onChange={(v) => void save({ autoPlayNext: v })} />
        <ToggleRow id="autoSkipIntro" label="Auto-skip intro" description="Uses the provider's intro markers when present." checked={p.autoSkipIntro} onChange={(v) => void save({ autoSkipIntro: v })} />
        <ToggleRow id="autoSkipOutro" label="Auto-skip outro" description="Uses the provider's outro markers when present." checked={p.autoSkipOutro} onChange={(v) => void save({ autoSkipOutro: v })} />
        <ToggleRow id="startMuted" label="Start muted" checked={p.startMuted} onChange={(v) => void save({ startMuted: v })} />
        <ToggleRow id="captionsEnabled" label="Show subtitles by default" checked={p.captionsEnabled} onChange={(v) => void save({ captionsEnabled: v })} />
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Skip interval (seconds)" htmlFor="seekInterval">
          <Select
            id="seekInterval"
            value={String(p.seekInterval)}
            onChange={(v) => void save({ seekInterval: Number(v) })}
            options={[5, 10, 15, 30].map((n) => ({ value: String(n), label: `${n}s` }))}
          />
        </Field>
        <Field label="Preferred quality" htmlFor="preferredQuality">
          <Select
            id="preferredQuality"
            value={p.preferredQuality}
            onChange={(v) => void save({ preferredQuality: v })}
            options={[
              { value: "auto", label: "Auto" },
              { value: "1080", label: "1080p" },
              { value: "720", label: "720p" },
              { value: "480", label: "480p" },
              { value: "360", label: "360p" },
            ]}
          />
        </Field>
        <Field label="Preferred audio" htmlFor="preferredCategory">
          <Select
            id="preferredCategory"
            value={p.preferredCategory}
            onChange={(v) => void save({ preferredCategory: v })}
            options={[
              { value: "sub", label: "Subbed" },
              { value: "dub", label: "Dubbed" },
            ]}
          />
        </Field>
        <Field label="Playback speed" htmlFor="playbackRate">
          <Select
            id="playbackRate"
            value={String(p.playbackRate)}
            onChange={(v) => void save({ playbackRate: Number(v) })}
            options={[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => ({ value: String(n), label: `${n}×` }))}
          />
        </Field>
      </div>
    </Panel>
  );
}
