"use client";

/**
 * Settings board — the client island behind /settings. Loads capabilities +
 * session + settings once, then renders tabs. Every panel shows an EXPLICIT
 * disabled state when its backing infra is absent (DB, AniList, email) rather than a
 * dead form. Tabs are deep-linkable via ?tab=.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  api,
  type PublicCapabilitiesResponse,
  type PublicSettings,
  type SessionResponse,
} from "./api";
import { AccountPanel } from "./panels/AccountPanel";
import { PlaybackPanel } from "./panels/PlaybackPanel";
import { GeneralPanel } from "./panels/GeneralPanel";
import { TrackingPanel } from "./panels/TrackingPanel";
import { NotificationsPanel } from "./panels/NotificationsPanel";
import { AniListPanel } from "./panels/AniListPanel";
import { MyAnimeListPanel } from "./panels/MyAnimeListPanel";
import { DataPanel } from "./panels/DataPanel";
import { SecurityPanel } from "./panels/SecurityPanel";
import { DisabledNotice } from "./primitives";
import { cn } from "@/lib/utils/cn";

export const SETTINGS_TABS = [
  { id: "account", label: "Account & Profile" },
  { id: "playback", label: "Playback" },
  { id: "general", label: "General" },
  { id: "tracking", label: "Tracking" },
  { id: "notifications", label: "Notifications" },
  { id: "anilist", label: "AniList" },
  { id: "myanimelist", label: "MyAnimeList" },
  { id: "data", label: "Data" },
  { id: "security", label: "Security" },
] as const;

export type SettingsTabId = (typeof SETTINGS_TABS)[number]["id"];

export interface SettingsContext {
  capabilities: PublicCapabilitiesResponse;
  session: SessionResponse | null;
  settings: PublicSettings | null;
  signedIn: boolean;
  /** Patch settings and optimistically reflect the result. */
  saveSettings: (patch: Record<string, unknown>) => Promise<boolean>;
  reloadSettings: () => Promise<void>;
}

export function SettingsBoard() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as SettingsTabId | null) ?? "account";
  const [tab, setTab] = useState<SettingsTabId>(
    SETTINGS_TABS.some((t) => t.id === initialTab) ? initialTab : "account",
  );

  const [capabilities, setCapabilities] = useState<PublicCapabilitiesResponse | null>(null);
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [capsRes, sessionRes] = await Promise.all([
      api.get<PublicCapabilitiesResponse>("/api/capabilities"),
      api.get<SessionResponse>("/api/auth/session"),
    ]);
    const caps = capsRes.data ?? { database: false, auth: false, anilist: { configured: false }, myanimelist: { configured: false }, email: false, cron: false };
    setCapabilities(caps);
    setSession(sessionRes.data);
    const signedIn = Boolean(sessionRes.data?.user?.id);
    if (signedIn && caps.database && caps.auth) {
      const s = await api.get<PublicSettings>("/api/settings");
      setSettings(s.ok ? s.data : null);
    } else {
      setSettings(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep the tab in sync with the URL (nav deep-links to ?tab=account).
  useEffect(() => {
    const next = searchParams.get("tab") as SettingsTabId | null;
    if (next && SETTINGS_TABS.some((t) => t.id === next)) setTab(next);
  }, [searchParams]);

  const saveSettings = useCallback(async (patch: Record<string, unknown>) => {
    // Optimistic update so toggles feel instant.
    setSettings((prev) => (prev ? mergeSettings(prev, patch) : prev));
    const res = await api.patch<PublicSettings>("/api/settings", patch);
    if (res.ok && res.data) {
      setSettings(res.data);
      return true;
    }
    // Roll back on failure.
    const s = await api.get<PublicSettings>("/api/settings");
    if (s.ok) setSettings(s.data);
    return false;
  }, []);

  const reloadSettings = useCallback(async () => {
    const s = await api.get<PublicSettings>("/api/settings");
    if (s.ok) setSettings(s.data);
  }, []);

  const ctx: SettingsContext = useMemo(
    () => ({
      capabilities: capabilities ?? { database: false, auth: false, anilist: { configured: false }, myanimelist: { configured: false }, email: false, cron: false },
      session,
      settings,
      signedIn: Boolean(session?.user?.id),
      saveSettings,
      reloadSettings,
    }),
    [capabilities, session, settings, saveSettings, reloadSettings],
  );

  if (loading) {
    return <SettingsSkeleton />;
  }

  // The DB (which gates auth + almost every panel) is the master capability.
  if (!ctx.capabilities.database) {
    return (
      <DisabledNotice>
        Accounts and cloud sync are not configured on this deployment. Playback,
        browsing and your local watch history continue to work normally. An
        administrator can enable them by setting the backend environment variables.
      </DisabledNotice>
    );
  }

  return (
    <div className="flex flex-col gap-5 md:flex-row md:gap-8">
      <TabList tab={tab} onSelect={setTab} />
      <div className="min-w-0 flex-1">
        {tab === "account" && <AccountPanel ctx={ctx} />}
        {tab === "playback" && <PlaybackPanel ctx={ctx} />}
        {tab === "general" && <GeneralPanel ctx={ctx} />}
        {tab === "tracking" && <TrackingPanel ctx={ctx} />}
        {tab === "notifications" && <NotificationsPanel ctx={ctx} />}
        {tab === "anilist" && <AniListPanel ctx={ctx} />}
        {tab === "myanimelist" && <MyAnimeListPanel ctx={ctx} />}
        {tab === "data" && <DataPanel ctx={ctx} />}
        {tab === "security" && <SecurityPanel ctx={ctx} />}
      </div>
    </div>
  );
}

function TabList({ tab, onSelect }: { tab: SettingsTabId; onSelect: (t: SettingsTabId) => void }) {
  return (
    <nav aria-label="Settings sections" className="shrink-0">
      <ul className="flex gap-1 overflow-x-auto md:flex-col md:gap-0.5">
        {SETTINGS_TABS.map((t) => {
          const active = t.id === tab;
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(t.id)}
                className={cn(
                  "press whitespace-nowrap rounded-[var(--radius-btn)] px-3 py-2 text-left text-meta transition-colors duration-200 md:w-full",
                  active ? "bg-surface-2 text-snow" : "text-muted hover:text-snow",
                )}
              >
                {t.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Shallow-merge a flat patch into the grouped settings DTO for optimistic UI. */
function mergeSettings(prev: PublicSettings, patch: Record<string, unknown>): PublicSettings {
  const next: PublicSettings = structuredClone(prev);
  const groups: Record<string, keyof PublicSettings> = {
    profile: "profile", playback: "playback", general: "general",
    tracking: "tracking", notifications: "notifications",
  };
  for (const [section, key] of Object.entries(groups)) {
    const group = patch[section];
    if (group && typeof group === "object") {
      Object.assign(next[key] as object, group);
    }
  }
  // Flat patches (the common case from the toggles).
  for (const [k, v] of Object.entries(patch)) {
    if (k in next.playback) (next.playback as Record<string, unknown>)[k] = v;
    else if (k in next.general) (next.general as Record<string, unknown>)[k] = v;
    else if (k in next.tracking) (next.tracking as Record<string, unknown>)[k] = v;
    else if (k in next.notifications) (next.notifications as Record<string, unknown>)[k] = v;
    else if (k in next.profile) (next.profile as Record<string, unknown>)[k] = v;
  }
  return next;
}

function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-5 md:flex-row md:gap-8" aria-busy>
      <div className="hidden w-44 shrink-0 flex-col gap-2 md:flex">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-8 rounded-[var(--radius-btn)]" />
        ))}
      </div>
      <div className="min-w-0 flex-1 space-y-4">
        <div className="skeleton h-40 rounded-[var(--radius-lg)]" />
        <div className="skeleton h-56 rounded-[var(--radius-lg)]" />
      </div>
    </div>
  );
}
