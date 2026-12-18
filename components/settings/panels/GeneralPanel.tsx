"use client";

import type { SettingsContext } from "../SettingsBoard";
import { Panel, ToggleRow, Field, Select, DisabledNotice } from "../primitives";

export function GeneralPanel({ ctx }: { ctx: SettingsContext }) {
  if (!ctx.signedIn || !ctx.settings) {
    return <DisabledNotice>Sign in to manage general preferences.</DisabledNotice>;
  }
  const g = ctx.settings.general;

  return (
    <Panel title="General">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Theme" htmlFor="theme">
          <Select
            id="theme"
            value={g.theme}
            onChange={(v) => void ctx.saveSettings({ theme: v })}
            options={[
              { value: "dark", label: "Dark (default)" },
              { value: "light", label: "Light" },
              { value: "system", label: "Match system" },
            ]}
          />
        </Field>
      </div>
      <div className="mt-4 divide-y divide-line/40">
        <ToggleRow
          id="reduceMotion"
          label="Reduce motion"
          description="Minimise animations and transitions across the site."
          checked={g.reduceMotion}
          onChange={(v) => void ctx.saveSettings({ reduceMotion: v })}
        />
      </div>
    </Panel>
  );
}
