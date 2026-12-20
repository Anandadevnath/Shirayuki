"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { api, type PublicSettings } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { Field, TextInput, TextArea, Panel, PrimaryButton, SaveIndicator, GHOST_BUTTON } from "../primitives";

export function AccountPanel({ ctx }: { ctx: SettingsContext }) {
  const { update } = useSession();
  const [form, setForm] = useState({
    username: ctx.settings?.profile.username ?? "",
    displayName: ctx.settings?.profile.displayName ?? "",
    bio: ctx.settings?.profile.bio ?? "",
    website: ctx.settings?.profile.website ?? "",
    avatarUrl: ctx.settings?.profile.avatarUrl ?? "",
  });
  const saved = {
    username: ctx.settings?.profile.username ?? "",
    displayName: ctx.settings?.profile.displayName ?? "",
    bio: ctx.settings?.profile.bio ?? "",
    website: ctx.settings?.profile.website ?? "",
    avatarUrl: ctx.settings?.profile.avatarUrl ?? "",
  };
  const dirty = (Object.keys(saved) as (keyof typeof saved)[]).some((k) => saved[k] !== form[k]);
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
        <Link
          href="/login?next=%2Fsettings%3Ftab%3Daccount"
          className="inline-flex rounded-[var(--radius-btn)] bg-frost px-4 py-2.5 text-meta font-medium on-frost transition-transform hover:scale-[1.02] active:scale-95"
        >
          Sign in or create account
        </Link>
      </Panel>
    );
  }

  async function save() {
    setState("saving");
    setError(null);
    const res = await api.patch<PublicSettings>("/api/settings/profile", {
      username: form.username || undefined,
      displayName: form.displayName,
      bio: form.bio,
      website: form.website,
      avatarUrl: form.avatarUrl,
    });
    if (res.ok) {
      setState("saved");
      await ctx.reloadSettings();
      try {
        await update({ name: form.displayName || null, image: form.avatarUrl || null });
      } catch {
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
        <div className="mb-6 flex items-center gap-4">
          <Avatar url={form.avatarUrl} name={form.displayName || form.username || ctx.session?.user?.email || "?"} />
          <div className="min-w-0">
            <p className="truncate text-body font-medium text-snow">{form.displayName || form.username || "Your profile"}</p>
            <p className="truncate text-caption text-faint">{ctx.session?.user?.email}</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Username" htmlFor="username" hint="3–30 letters, numbers, dashes or underscores.">
            <TextInput id="username" value={form.username} onChange={(v) => setForm((f) => ({ ...f, username: v }))} autoComplete="username" maxLength={30} />
          </Field>
          <Field label="Display name" htmlFor="displayName" hint="Shown in the navigation bar instead of your username.">
            <TextInput id="displayName" value={form.displayName} onChange={(v) => setForm((f) => ({ ...f, displayName: v }))} autoComplete="nickname" maxLength={50} />
          </Field>
          <Field label="Website" htmlFor="website">
            <TextInput id="website" type="url" value={form.website} onChange={(v) => setForm((f) => ({ ...f, website: v }))} placeholder="https://example.com" />
          </Field>
          <Field label="Avatar image URL" htmlFor="avatarUrl" hint={
              <>
                Upload your image at{" "}
                <a
                  href="https://postimages.org"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-frost underline underline-offset-2 hover:brightness-110"
                >
                  postimages.org
                </a>
                , then paste the <strong className="font-medium text-muted">Direct link</strong> (ends in .png, .jpg or .webp).
              </>
            }>
            <TextInput id="avatarUrl" type="url" value={form.avatarUrl} onChange={(v) => setForm((f) => ({ ...f, avatarUrl: v }))} placeholder="https://example.com/me.png" />
          </Field>
        </div>
        <div className="mt-5">
          <Field label="Bio" htmlFor="bio">
            <TextArea id="bio" value={form.bio} onChange={(v) => setForm((f) => ({ ...f, bio: v }))} maxLength={500} placeholder="Tell people what you like to watch." />
          </Field>
        </div>
        {error && <p className="mt-3 text-caption text-red-400" role="alert">{error}</p>}
        <div className="mt-5 flex items-center gap-3">
          <PrimaryButton onClick={save} loading={state === "saving"} disabled={!dirty}>Save profile</PrimaryButton>
          <button type="button" className={GHOST_BUTTON} disabled={!dirty} onClick={() => setForm(saved)}>Reset</button>
          <SaveIndicator state={state} successMessage="Profile saved" errorMessage={error ?? "Couldn't save your profile"} />
        </div>
      </Panel>

      <SessionPanel />
    </div>
  );
}

function Avatar({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (url && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" onError={() => setFailed(true)} className="size-16 shrink-0 rounded-full border border-line/70 object-cover" />
    );
  }
  return (
    <span className="grid size-16 shrink-0 place-items-center rounded-full border border-frost/40 bg-frost-soft text-section text-frost">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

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
        className={GHOST_BUTTON}
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
    </Panel>
  );
}
