"use client";

import { useCallback, useEffect, useState } from "react";
import { useToastOn } from "@/lib/stores/toast";
import { api, type TrackerStatus } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, PrimaryButton, DisabledNotice, TrackerAccount, SyncActivity } from "../primitives";

export function MyAnimeListPanel({ ctx }: { ctx: SettingsContext }) {
  const [status, setStatus] = useState<TrackerStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  useToastOn(flash, /fail|could not|cancel|error/i.test(flash ?? "") ? "error" : "success");

  const load = useCallback(async () => {
    const res = await api.get<TrackerStatus>("/api/integrations/myanimelist/status");
    if (res.ok) setStatus(res.data);
  }, []);

  useEffect(() => {
    if (ctx.signedIn && ctx.capabilities.myanimelist.configured) void load();
  }, [ctx.signedIn, ctx.capabilities.myanimelist.configured, load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const m = params.get("mal");
    if (m === "connected") setFlash("MyAnimeList connected.");
    else if (m === "denied") setFlash("Authorization was cancelled.");
    else if (m === "error") setFlash(`Connection failed: ${params.get("reason") ?? "unknown error"}`);
  }, []);

  if (!ctx.signedIn) {
    return <DisabledNotice>Sign in to link your MyAnimeList account.</DisabledNotice>;
  }
  if (!ctx.capabilities.myanimelist.configured) {
    return (
      <DisabledNotice>
        MyAnimeList sync is not configured on this deployment. An administrator must
        set the MyAnimeList OAuth credentials and a token-encryption key to enable it.
      </DisabledNotice>
    );
  }

  async function connect() {
    window.location.href = "/api/integrations/myanimelist/connect";
  }

  async function disconnect() {
    setBusy(true);
    await api.post("/api/integrations/myanimelist/disconnect");
    await load();
    setBusy(false);
    setFlash("MyAnimeList disconnected.");
  }

  async function syncNow() {
    setBusy(true);
    const res = await api.post<{ queued: boolean }>("/api/integrations/myanimelist/sync", {});
    setBusy(false);
    setFlash(res.ok ? "Sync queued. Progress will appear below." : res.error ?? "Could not start a sync.");
    setTimeout(() => void load(), 1500);
  }

  const c = status?.connection ?? null;
  const connected = Boolean(c?.connected) && !c?.needsReconnect;

  return (
    <Panel
      title="MyAnimeList"
      description="Link your MyAnimeList account to push your watch progress (separately from AniList). MyAnimeList is a linked connection only — it is never used to sign in to Shirayuki."
    >
      {flash && <p className="mb-3 text-caption text-frost" role="status">{flash}</p>}

      {!connected ? (
        <div>
          {c?.needsReconnect && (
            <p className="mb-3 text-caption text-amber-400">
              Your MyAnimeList connection needs to be re-authorized.
            </p>
          )}
          <PrimaryButton onClick={() => void connect()}>Connect MyAnimeList</PrimaryButton>
        </div>
      ) : (
        <TrackerAccount
          connection={c}
          busy={busy}
          onSync={() => void syncNow()}
          onDisconnect={() => void disconnect()}
        />
      )}

      {status && <SyncActivity jobs={status.jobs} />}
    </Panel>
  );
}
