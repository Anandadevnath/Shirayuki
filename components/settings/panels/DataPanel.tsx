"use client";

import { useRef, useState } from "react";
import { api } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Panel, DisabledNotice, PrimaryButton } from "../primitives";

interface ChangeSet {
  watchlist: { add: string[]; update: string[]; skip: string[]; conflict: string[] };
  history: { add: string[]; skip: string[] };
  totals: { add: number; update: number; skip: number; conflict: number };
}

export function DataPanel({ ctx }: { ctx: SettingsContext }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ token: string; changeSet: ChangeSet; payload: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!ctx.signedIn) {
    return <DisabledNotice>Sign in to export or import your data.</DisabledNotice>;
  }

  async function onFile(file: File) {
    setBusy(true);
    setError(null);
    setMessage(null);
    setPreview(null);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      // Phase 1: preview (writes nothing).
      const res = await api.post<{ previewToken: string; changeSet: ChangeSet }>("/api/import/preview", payload);
      if (!res.ok || !res.data) {
        setError(res.error ?? "Could not preview this file.");
      } else {
        setPreview({ token: res.data.previewToken, changeSet: res.data.changeSet, payload });
      }
    } catch {
      setError("That file is not valid JSON.");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    // Phase 2: apply (single transaction). The payload is re-sent so the server
    // can verify it matches what was previewed.
    const res = await api.post<{ applied: boolean }>("/api/import/apply", {
      previewToken: preview.token,
      payload: preview.payload,
    });
    setBusy(false);
    if (res.ok) {
      setMessage("Import applied.");
      setPreview(null);
      await ctx.reloadSettings();
    } else {
      setError(res.error ?? "Import failed. Run a new preview.");
      setPreview(null);
    }
  }

  return (
    <Panel title="Data" description="Export your settings, watchlist and history, or import a previous export.">
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="text-meta font-medium text-snow">Export</h3>
          <p className="mt-1 text-caption text-faint">Downloads a JSON file with your settings, watchlist and watch history.</p>
          <div className="mt-3">
            <a
              href="/api/settings/export"
              className="press inline-block rounded-[var(--radius-btn)] border border-line/70 px-4 py-2 text-meta text-muted hover:text-snow"
              download
            >
              Download export
            </a>
          </div>
        </div>

        <div>
          <h3 className="text-meta font-medium text-snow">Import</h3>
          <p className="mt-1 text-caption text-faint">
            Importing previews the changes first — nothing is written until you confirm.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.target.value = "";
            }}
          />
          <div className="mt-3">
            <PrimaryButton onClick={() => fileRef.current?.click()} loading={busy}>
              Choose file…
            </PrimaryButton>
          </div>

          {preview && (
            <div className="mt-4 rounded-[var(--radius-btn)] border border-line/60 bg-surface-2 p-4">
              <h4 className="text-meta text-snow">Preview</h4>
              <ul className="mt-2 space-y-1 text-caption text-muted">
                <li>{preview.changeSet.totals.add} to add</li>
                <li>{preview.changeSet.totals.update} to update</li>
                <li>{preview.changeSet.totals.skip} unchanged (skipped)</li>
                <li className={preview.changeSet.totals.conflict ? "text-amber-400" : ""}>
                  {preview.changeSet.totals.conflict} conflict{preview.changeSet.totals.conflict === 1 ? "" : "s"} (duplicates in the file — skipped)
                </li>
              </ul>
              <div className="mt-3 flex gap-3">
                <PrimaryButton onClick={() => void apply()} loading={busy}>Apply import</PrimaryButton>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="press rounded-[var(--radius-btn)] border border-line/70 px-4 py-2 text-meta text-muted hover:text-snow"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {message && <p className="mt-3 text-caption text-frost" role="status">{message}</p>}
          {error && <p className="mt-3 text-caption text-red-400" role="alert">{error}</p>}
        </div>
      </div>
    </Panel>
  );
}
