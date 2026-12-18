"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { api, type PublicSettings } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Field, TextInput, Panel, PrimaryButton, SaveIndicator, DisabledNotice } from "../primitives";

export function AccountPanel({ ctx }: { ctx: SettingsContext }) {
  const { update } = useSession();
  const [form, setForm] = useState({
    username: ctx.settings?.profile.username ?? "",
    displayName: ctx.settings?.profile.displayName ?? "",
    bio: ctx.settings?.profile.bio ?? "",
    website: ctx.settings?.profile.website ?? "",
    avatarUrl: ctx.settings?.profile.avatarUrl ?? "",
  });
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ctx.settings) return;
    setForm({
      username: ctx.settings.profile.username ?? "",
      displayName: ctx.settings.profile.displayName ?? "",
      bio: ctx.settings.profile.bio ?? "",
      website: ctx.settings.profile.website ?? "",
      avatarUrl: ctx.settings.profile.avatarUrl ?? "",
    });
  }, [ctx.settings]);

  if (!ctx.signedIn) {
    return (
      <Panel title="Account & profile" description="Sign in to manage your profile and sync your watch history across devices.">
        <SignInForm />
      </Panel>
    );
  }

  async function save() {
    setState("saving");
    setError(null);
    const res = await api.patch<PublicSettings>("/api/settings/profile", {
      username: form.username || undefined,
      displayName: form.displayName || undefined,
      bio: form.bio || undefined,
      website: form.website || undefined,
      avatarUrl: form.avatarUrl || undefined,
    });
    if (res.ok) {
      setState("saved");
      await ctx.reloadSettings();
      // Mint a fresh JWT so the nav's account affordance shows the new
      // name/avatar immediately (JWT session strategy + SessionProvider).
      try {
        await update({ name: form.displayName || null, image: form.avatarUrl || null });
      } catch {
        /* profile is already saved server-side */
      }
      setTimeout(() => setState("idle"), 1500);
    } else {
      setState("error");
      setError(res.error ?? "Could not save your profile.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Panel
        title="Account & profile"
        description={`Signed in as ${ctx.session?.user?.email ?? "your account"}.`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" htmlFor="username" hint="3–30 letters, numbers, dashes or underscores.">
            <TextInput id="username" value={form.username} onChange={(v) => setForm((f) => ({ ...f, username: v }))} autoComplete="username" />
          </Field>
          <Field label="Display name" htmlFor="displayName">
            <TextInput id="displayName" value={form.displayName} onChange={(v) => setForm((f) => ({ ...f, displayName: v }))} autoComplete="nickname" />
          </Field>
          <Field label="Website" htmlFor="website">
            <TextInput id="website" type="url" value={form.website} onChange={(v) => setForm((f) => ({ ...f, website: v }))} placeholder="https://…" />
          </Field>
          <Field label="Avatar image URL" htmlFor="avatarUrl" hint="Uploads aren't supported yet — paste a hosted image URL.">
            <TextInput id="avatarUrl" type="url" value={form.avatarUrl} onChange={(v) => setForm((f) => ({ ...f, avatarUrl: v }))} placeholder="https://…" />
          </Field>
        </div>
        <div className="mt-4">
          <Field label="Bio" htmlFor="bio">
            <textarea
              id="bio"
              value={form.bio}
              maxLength={500}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
              rows={3}
              className="w-full rounded-[var(--radius-btn)] border border-line/70 bg-surface px-3 py-2 text-body text-snow placeholder:text-faint focus-visible:border-frost/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
            />
          </Field>
        </div>
        {error && <p className="mt-2 text-caption text-red-400">{error}</p>}
        <div className="mt-4 flex items-center gap-3">
          <PrimaryButton onClick={save} loading={state === "saving"}>Save profile</PrimaryButton>
          <SaveIndicator state={state} />
        </div>
      </Panel>

      <SessionPanel />
    </div>
  );
}

/** Sign out of the current session. */
function SessionPanel() {
  const [busy, setBusy] = useState(false);
  return (
    <Panel title="Session" description="Sign out of Shirayuki on this device.">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const { signOut } = await import("next-auth/react");
          await signOut({ redirectTo: "/" });
        }}
        className="press rounded-[var(--radius-btn)] border border-line/70 px-4 py-2 text-meta text-muted transition-colors hover:border-frost/50 hover:text-snow disabled:opacity-50"
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </Panel>
  );
}

function SignInForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    if (mode === "up") {
      const reg = await api.post<{ userId: string }>("/api/auth/register", { email, password });
      if (!reg.ok) {
        setBusy(false);
        setError(reg.error ?? "Could not create your account.");
        return;
      }
    }
    // Auth.js credentials sign-in (same-origin; CSRF token fetched by Auth.js).
    const csrfRes = await fetch("/api/auth/csrf", { credentials: "same-origin" });
    const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
    const params = new URLSearchParams({ email, password, csrfToken, callbackUrl: "/settings?tab=account" });
    const res = await fetch("/api/auth/callback/credentials", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
    setBusy(false);
    if (res.ok) {
      window.location.href = "/settings?tab=account";
    } else {
      setError("Invalid email or password.");
    }
  }

  return (
    <div className="max-w-md">
      <div className="mb-4 flex gap-2">
        <button
          type="button"
          onClick={() => setMode("in")}
          className={`press rounded-[var(--radius-btn)] px-3 py-1.5 text-meta ${mode === "in" ? "bg-surface-2 text-snow" : "text-muted hover:text-snow"}`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("up")}
          className={`press rounded-[var(--radius-btn)] px-3 py-1.5 text-meta ${mode === "up" ? "bg-surface-2 text-snow" : "text-muted hover:text-snow"}`}
        >
          Create account
        </button>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field label="Email" htmlFor="auth-email">
          <TextInput id="auth-email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        </Field>
        <Field label="Password" htmlFor="auth-password" hint={mode === "up" ? "At least 8 characters; mix letters with numbers or symbols." : undefined}>
          <TextInput
            id="auth-password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === "up" ? "new-password" : "current-password"}
          />
        </Field>
        {error && <p className="text-caption text-red-400">{error}</p>}
        <div>
          <PrimaryButton type="submit" loading={busy}>
            {mode === "in" ? "Sign in" : "Create account"}
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}

export { DisabledNotice };
