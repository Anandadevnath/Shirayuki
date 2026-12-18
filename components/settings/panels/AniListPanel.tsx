"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, PrimaryButton, DisabledNotice } from "../primitives";

interface AniListStatus {
  configured: boolean;
  connection: {
    provider: string;
    connected: boolean;
    needsReconnect: boolean;
    trackerUsername: string | null;
    lastSyncAt: string | null;
  } | null;
  jobs: { id: string; operation: string; status: string; attempts: number; lastError: string | null }[];
}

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
  const [status, setStatus] = useState<AniListStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [unmapped, setUnmapped] = useState<UnmappedItem[]>([]);

  const load = useCallback(async () => {
    const res = await api.get<AniListStatus>("/api/integrations/anilist/status");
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

  // Surface the redirect result (?anilist=connected|denied|error).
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
    // Server-side redirect to AniList's authorize page (never a browser fetch).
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
    // Push the newly-linked title right away.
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
        <div className="flex flex-col gap-4">
          <dl className="grid gap-2 text-body sm:grid-cols-2">
            <div>
              <dt className="text-caption text-faint">Account</dt>
              <dd className="text-snow">{c?.trackerUsername ?? "Connected"}</dd>
            </div>
            <div>
              <dt className="text-caption text-faint">Last sync</dt>
              <dd className="text-snow">{c?.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString() : "Never"}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <PrimaryButton onClick={() => void syncNow()} loading={busy}>Sync now</PrimaryButton>
            <button
              type="button"
              onClick={() => void disconnect()}
              disabled={busy}
              className="press rounded-[var(--radius-btn)] border border-line/70 px-4 py-2 text-meta text-muted hover:text-snow disabled:opacity-50"
            >
              Disconnect
            </button>
          </div>
        </div>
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

      {status && status.jobs.length > 0 && (
        <div className="mt-5">
          <h3 className="text-meta font-medium text-snow">Recent sync activity</h3>
          <ul className="mt-2 divide-y divide-line/40 text-caption">
            {status.jobs.map((j) => (
              <li key={j.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-muted">{j.operation.replace(/_/g, " ").toLowerCase()}</span>
                <span className={j.status === "PERMANENTLY_FAILED" ? "text-red-400" : j.status === "COMPLETED" ? "text-frost" : "text-faint"}>
                  {j.status.replace(/_/g, " ").toLowerCase()}
                  {j.lastError ? ` — ${j.lastError}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
