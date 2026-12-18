"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, PrimaryButton, DisabledNotice } from "../primitives";

interface MalStatus {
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

export function MyAnimeListPanel({ ctx }: { ctx: SettingsContext }) {
  const [status, setStatus] = useState<MalStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await api.get<MalStatus>("/api/integrations/myanimelist/status");
    if (res.ok) setStatus(res.data);
  }, []);

  useEffect(() => {
    if (ctx.signedIn && ctx.capabilities.myanimelist.configured) void load();
  }, [ctx.signedIn, ctx.capabilities.myanimelist.configured, load]);

  // Surface the redirect result (?mal=connected|denied|error).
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
    // Server-side redirect to MAL's authorize page (never a browser fetch).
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
