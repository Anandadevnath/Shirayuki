"use client";

import { useCallback, useEffect, useState } from "react";
import { useToastOn } from "@/lib/stores/toast";
import { api, type TrackerStatus } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, PrimaryButton, DisabledNotice, TrackerAccount, SyncActivity } from "../primitives";

interface UnmappedCandidate {
  anilistId: number;
  anilistTitle: string | null;
  confidence: number;
}

interface UnmappedItem {
  providerId: string;
  title: string;
  poster: string | null;
  type: string | null;
  candidates: UnmappedCandidate[];
}

export function AniListPanel({ ctx }: { ctx: SettingsContext }) {
  const [status, setStatus] = useState<TrackerStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  useToastOn(flash, /fail|could not|cancel|error/i.test(flash ?? "") ? "error" : "success");
  const [unmapped, setUnmapped] = useState<UnmappedItem[]>([]);

  const load = useCallback(async () => {
    const res = await api.get<TrackerStatus>("/api/integrations/anilist/status");
    if (res.ok) setStatus(res.data);
  }, []);

  const loadUnmapped = useCallback(async () => {
    const res = await api.get<{ items: UnmappedItem[] }>("/api/integrations/anilist/unmapped");
    if (res.ok) setUnmapped(res.data?.items ?? []);
  }, []);

  useEffect(() => {
    if (ctx.signedIn && ctx.capabilities.anilist.configured) void load();
  }, [ctx.signedIn, ctx.capabilities.anilist.configured, load]);

  useEffect(() => {
    if (ctx.signedIn && ctx.capabilities.anilist.configured) void loadUnmapped();
  }, [ctx.signedIn, ctx.capabilities.anilist.configured, loadUnmapped]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get("anilist");
    if (a === "connected") setFlash("AniList connected.");
    else if (a === "denied") setFlash("Authorization was cancelled.");
    else if (a === "error") setFlash(`Connection failed: ${params.get("reason") ?? "unknown error"}`);
  }, []);

  if (!ctx.signedIn) {
    return <DisabledNotice>Sign in to link your AniList account.</DisabledNotice>;
  }
  if (!ctx.capabilities.anilist.configured) {
    return (
      <DisabledNotice>
        AniList sync is not configured on this deployment. An administrator must
        set the AniList OAuth credentials and a token-encryption key to enable it.
      </DisabledNotice>
    );
  }

  async function connect() {
    window.location.href = "/api/integrations/anilist/connect";
  }

  async function disconnect() {
    setBusy(true);
    await api.post("/api/integrations/anilist/disconnect");
    await load();
    setBusy(false);
    setFlash("AniList disconnected.");
  }

  async function syncNow() {
    setBusy(true);
    const res = await api.post<{ queued: boolean }>("/api/integrations/anilist/sync", {});
    setBusy(false);
    setFlash(res.ok ? "Sync queued. Progress will appear below." : res.error ?? "Could not start a sync.");
    setTimeout(() => void load(), 1500);
    setTimeout(() => void loadUnmapped(), 2500);
  }

  async function confirm(providerId: string, anilistId: number) {
    setBusy(true);
    const res = await api.post("/api/integrations/anilist/map", { providerId, anilistId });
    setBusy(false);
    if (!res.ok) {
      setFlash(res.error ?? "Could not link that title.");
      return;
    }
    setFlash("Title linked to AniList. Syncing…");
    setUnmapped((prev) => prev.filter((i) => i.providerId !== providerId));
    void api.post("/api/integrations/anilist/sync", { providerId });
  }

  const c = status?.connection ?? null;
  const connected = Boolean(c?.connected) && !c?.needsReconnect;

  return (
    <Panel
      title="AniList"
      description="Link your AniList account to push your watch progress. AniList is a linked connection only — it is never used to sign in to Shirayuki."
    >
      {flash && <p className="mb-3 text-caption text-frost" role="status">{flash}</p>}

      {!connected ? (
        <div>
          {c?.needsReconnect && (
            <p className="mb-3 text-caption text-amber-400">
              Your AniList connection needs to be re-authorized.
            </p>
          )}
          <PrimaryButton onClick={() => void connect()}>Connect AniList</PrimaryButton>
        </div>
      ) : (
        <TrackerAccount
          connection={c}
          busy={busy}
          onSync={() => void syncNow()}
          onDisconnect={() => void disconnect()}
        />
      )}

      {connected && unmapped.length > 0 && (
        <div className="mt-6">
          <h3 className="text-meta font-medium text-snow">Titles awaiting an AniList match</h3>
          <p className="mt-1 text-caption text-faint">
            These bookmarked titles have no confirmed AniList entry yet, so they
            are not being synced. Pick the correct match to link and sync it.
          </p>
          <ul className="mt-3 flex flex-col gap-4">
            {unmapped.map((item) => (
              <li key={item.providerId} className="rounded-[var(--radius-btn)] border border-line/50 p-3">
                <p className="text-body text-snow">{item.title}</p>
                {item.candidates.length === 0 ? (
                  <p className="mt-1 text-caption text-faint">
                    No AniList candidates found. It will retry on your next sync.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {item.candidates.map((cand) => (
                      <li key={cand.anilistId} className="flex items-center justify-between gap-3">
                        <span className="text-caption text-muted">
                          {cand.anilistTitle ?? `AniList #${cand.anilistId}`}
                          <span className="ml-2 text-faint">{Math.round(cand.confidence * 100)}%</span>
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void confirm(item.providerId, cand.anilistId)}
                          className="press rounded-[var(--radius-btn)] border border-frost/60 px-3 py-1 text-caption text-frost hover:bg-frost/10 disabled:opacity-50"
                        >
                          Link
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {status && <SyncActivity jobs={status.jobs} />}
    </Panel>
  );
}
