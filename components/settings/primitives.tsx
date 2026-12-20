"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useToastOn } from "@/lib/stores/toast";
import type { TrackerStatus } from "./api";

const CONTROL =
  "w-full rounded-[var(--radius-btn)] border border-line/70 bg-surface-2/60 px-3.5 py-2.5 text-body text-snow placeholder:text-faint/60 " +
  "transition-[border-color,background-color] duration-150 hover:border-line focus-visible:border-frost/60 focus-visible:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost";

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-meta font-medium text-snow">
        {label}
      </label>
      {children}
      {hint && <p className="text-caption text-faint">{hint}</p>}
    </div>
  );
}

export function TextInput({
  id,
  value,
  onChange,
  type = "text",
  placeholder,
  disabled,
  autoComplete,
  maxLength,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  autoComplete?: string;
  maxLength?: number;
}) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const input = (
    <input
      id={id}
      type={isPassword && shown ? "text" : type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      autoComplete={autoComplete}
      maxLength={maxLength}
      className={cn(CONTROL, isPassword && "pr-11", disabled && "cursor-not-allowed opacity-50")}
    />
  );
  if (!isPassword) return input;
  return (
    <div className="relative">
      {input}
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        disabled={disabled}
        aria-label={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted transition-colors hover:text-snow focus-visible:text-frost disabled:opacity-50"
      >
        {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function TextArea({
  id,
  value,
  onChange,
  maxLength,
  rows = 4,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={cn(CONTROL, "resize-y pb-7")}
      />
      {maxLength && (
        <span className="pointer-events-none absolute bottom-2 right-3 text-caption tabular-nums text-faint/70">
          {value.length}/{maxLength}
        </span>
      )}
    </div>
  );
}

function Toggle({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "press relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150",
        checked ? "border-frost bg-frost" : "border-line bg-surface-2",
        disabled && "cursor-not-allowed opacity-40",
      )}
    >
      <span
        className={cn(
          "pointer-events-none block size-4 rounded-full shadow transition-transform duration-150 ease-out",
          checked ? "translate-x-6 bg-base" : "translate-x-1 bg-muted",
        )}
      />
    </button>
  );
}

export function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="-mx-2 flex items-center justify-between gap-6 rounded-[var(--radius-btn)] px-2 py-3.5 transition-colors duration-150 hover:bg-surface-2/50">
      <div className="min-w-0">
        <label htmlFor={id} className="block cursor-pointer text-body text-snow">
          {label}
        </label>
        {description && <p className="mt-0.5 max-w-xl text-caption text-faint">{description}</p>}
      </div>
      <Toggle id={id} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
  );
}

export function Select({
  id,
  value,
  onChange,
  options,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={cn(CONTROL, "cursor-pointer", disabled && "cursor-not-allowed opacity-50")}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
  loading,
  loadingLabel = "Saving…",
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  loading?: boolean;
  loadingLabel?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        "press on-frost rounded-[var(--radius-btn)] bg-frost px-5 py-2.5 text-meta font-semibold transition-[opacity,filter] duration-150 hover:brightness-110",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost",
        (disabled || loading) && "cursor-not-allowed opacity-50",
      )}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}

export function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="glass overflow-hidden rounded-[var(--radius-lg)] border border-line/60">
      <header className="border-b border-line/50 px-5 py-4 sm:px-6">
        <h2 className="text-section text-snow">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-caption text-faint">{description}</p>}
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

export function DisabledNotice({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-[var(--radius-btn)] border border-line/60 bg-surface-2 px-4 py-3 text-body text-muted"
    >
      {children}
    </div>
  );
}

export const GHOST_BUTTON =
  "press rounded-[var(--radius-btn)] border border-line/70 px-4 py-2.5 text-meta text-muted transition-colors duration-150 hover:border-frost/50 hover:text-snow disabled:cursor-not-allowed disabled:opacity-50";

export function SaveIndicator({ state, successMessage = "Saved", errorMessage = "Couldn't save" }: { state: "idle" | "saving" | "saved" | "error"; successMessage?: string; errorMessage?: string }) {
  useToastOn(state === "saved" ? successMessage : null, "success");
  useToastOn(state === "error" ? errorMessage : null, "error");
  if (state === "idle") return null;
  const map = {
    saving: { text: "Saving…", cls: "text-faint" },
    saved: { text: "Saved", cls: "text-frost" },
    error: { text: "Couldn't save", cls: "text-red-400" },
  } as const;
  const { text, cls } = map[state];
  return (
    <span role="status" className={cn("text-caption", cls)}>
      {text}
    </span>
  );
}

export function TrackerAccount({
  connection,
  busy,
  onSync,
  onDisconnect,
}: {
  connection: TrackerStatus["connection"];
  busy: boolean;
  onSync: () => void;
  onDisconnect: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-2 text-body sm:grid-cols-2">
        <div>
          <dt className="text-caption text-faint">Account</dt>
          <dd className="text-snow">{connection?.trackerUsername ?? "Connected"}</dd>
        </div>
        <div>
          <dt className="text-caption text-faint">Last sync</dt>
          <dd className="text-snow">{connection?.lastSyncAt ? new Date(connection.lastSyncAt).toLocaleString() : "Never"}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-3">
        <PrimaryButton onClick={onSync} loading={busy}>Sync now</PrimaryButton>
        <button
          type="button"
          onClick={onDisconnect}
          disabled={busy}
          className={GHOST_BUTTON}
        >
          Disconnect
        </button>
      </div>
    </div>
  );
}

export function SyncActivity({ jobs }: { jobs: TrackerStatus["jobs"] }) {
  if (jobs.length === 0) return null;
  return (
    <div className="mt-5">
      <h3 className="text-meta font-medium text-snow">Recent sync activity</h3>
      <ul className="mt-2 divide-y divide-line/40 text-caption">
        {jobs.map((j) => (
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
  );
}
