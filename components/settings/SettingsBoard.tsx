"use client";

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
import { DisabledNotice, SaveIndicator } from "./primitives";
import { cn } from "@/lib/utils/cn";
import { applySettings } from "@/lib/settings/apply";

const SETTINGS_TABS = [
  { id: "account", label: "Account & Profile", icon: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 20a8 8 0 0116 0" },
  { id: "playback", label: "Playback", icon: "M8 5v14l11-7z" },
  { id: "general", label: "General", icon: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" },
  { id: "tracking", label: "Tracking", icon: "M3 12h4l3-8 4 16 3-8h4" },
  { id: "notifications", label: "Notifications", icon: "M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8zM10 20a2 2 0 004 0" },
  { id: "anilist", label: "AniList", icon: "M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" },
  { id: "myanimelist", label: "MyAnimeList", icon: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" },
  { id: "data", label: "Data", icon: "M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3" },
  { id: "security", label: "Security", icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" },
] as const;

type SettingsTabId = (typeof SETTINGS_TABS)[number]["id"];

export interface SettingsContext {
  capabilities: PublicCapabilitiesResponse;
  session: SessionResponse | null;
  settings: PublicSettings | null;
  signedIn: boolean;
  saveSettings: (patch: Record<string, unknown>) => Promise<boolean>;
  reloadSettings: () => Promise<void>;
}

type SaveState = "idle" | "saving" | "saved" | "error";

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
  const [saveState, setSaveState] = useState<SaveState>("idle");

  const selectTab = useCallback((id: SettingsTabId) => {
    setTab(id);
    window.history.replaceState(null, "", `?tab=${id}`);
  }, []);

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

  useEffect(() => {
    if (settings) applySettings(settings);
  }, [settings]);

  useEffect(() => {
    if (saveState !== "saved") return;
    const t = setTimeout(() => setSaveState("idle"), 1800);
    return () => clearTimeout(t);
  }, [saveState]);

  useEffect(() => {
    const next = searchParams.get("tab") as SettingsTabId | null;
    if (next && SETTINGS_TABS.some((t) => t.id === next)) setTab(next);
  }, [searchParams]);

  const saveSettings = useCallback(async (patch: Record<string, unknown>) => {
    setSaveState("saving");
    setSettings((prev) => (prev ? mergeSettings(prev, patch) : prev));
    const res = await api.patch<PublicSettings>("/api/settings", patch);
    if (res.ok && res.data) {
      setSettings(res.data);
      setSaveState("saved");
      return true;
    }
    setSaveState("error");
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

  if (!ctx.capabilities.database) {
    return (
      <div className="stagger-rise">
        <DisabledNotice>
          Accounts and cloud sync are not configured on this deployment. Playback,
          browsing and your local watch history continue to work normally. An
          administrator can enable them by setting the backend environment variables.
        </DisabledNotice>
      </div>
    );
  }

  return (
    <div className="stagger-rise flex flex-col gap-5 md:flex-row md:gap-8">
      <TabList tab={tab} onSelect={selectTab} />
      <div className="relative min-w-0 flex-1">
        <div className="pointer-events-none absolute -top-8 right-0 h-5">
          <SaveIndicator state={saveState} />
        </div>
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
    <nav aria-label="Settings sections" className="shrink-0 md:sticky md:top-24 md:w-56 md:self-start">
      <ul className="scroll-frost -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 md:mx-0 md:flex-col md:gap-1 md:overflow-visible md:p-0">
        {SETTINGS_TABS.map((t) => {
          const active = t.id === tab;
          return (
            <li key={t.id} className="shrink-0 md:shrink">
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelect(t.id)}
                className={cn(
                  "press relative flex w-full items-center gap-2.5 whitespace-nowrap rounded-[var(--radius-btn)] border px-3.5 py-2.5 text-left text-meta transition-colors duration-150",
                  active
                    ? "border-frost/40 bg-frost-soft text-snow"
                    : "border-transparent text-muted hover:bg-surface-2/60 hover:text-snow",
                )}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={cn("size-4 shrink-0", active ? "text-frost" : "text-faint")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d={t.icon} />
                </svg>
                {t.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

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
