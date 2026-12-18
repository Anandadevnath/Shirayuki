"use client";

import { useState } from "react";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, ToggleRow, DisabledNotice, PrimaryButton } from "../primitives";

export function NotificationsPanel({ ctx }: { ctx: SettingsContext }) {
  const [permission, setPermission] = useState<NotificationPermission | null>(
    typeof Notification !== "undefined" ? Notification.permission : null,
  );

  if (!ctx.signedIn || !ctx.settings) {
    return <DisabledNotice>Sign in to manage notification preferences.</DisabledNotice>;
  }
  const n = ctx.settings.notifications;

  async function requestPermission() {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") await ctx.saveSettings({ browserNotifications: true });
  }

  return (
    <Panel
      title="Notifications"
      description="These preferences control what Shirayuki records for you. Background browser notifications are not delivered — no push service is configured — so you'll see updates when you open the site."
    >
      <div className="divide-y divide-line/40">
        <ToggleRow
          id="notifyNewEpisodes"
          label="New episode alerts"
          description="Record an in-app notice when a title in your watchlist gets a new episode."
          checked={n.notifyNewEpisodes}
          onChange={(v) => void ctx.saveSettings({ notifyNewEpisodes: v })}
        />
        <ToggleRow
          id="notifySyncErrors"
          label="Sync problem alerts"
          description="Notify me when a AniList sync fails."
          checked={n.notifySyncErrors}
          onChange={(v) => void ctx.saveSettings({ notifySyncErrors: v })}
        />
      </div>

      <div className="mt-5 rounded-[var(--radius-btn)] border border-line/60 bg-surface-2 p-4">
        <p className="text-body text-snow">Browser notifications</p>
        <p className="mt-1 text-caption text-faint">
          {permission === "granted"
            ? "Permission granted. Shirayuki can show notifications while the site is open."
            : permission === "denied"
              ? "Permission denied in your browser settings. Re-enable it in site settings to allow notifications."
              : "Grant permission to let Shirayuki show notifications while the site is open. This does not enable delivery when the site is closed."}
        </p>
        {permission !== "granted" && (
          <div className="mt-3">
            <PrimaryButton onClick={() => void requestPermission()} disabled={permission === "denied"}>
              {permission === "denied" ? "Permission blocked" : "Enable notifications"}
            </PrimaryButton>
          </div>
        )}
      </div>
    </Panel>
  );
}
