"use client";

import { useEffect, useState } from "react";
import { api } from "../api";
import type { SettingsContext } from "../SettingsBoard";
import { toast } from "@/lib/stores/toast";
import { Field, TextInput, Panel, PrimaryButton, DisabledNotice, SaveIndicator, GHOST_BUTTON } from "../primitives";

export function SecurityPanel({ ctx }: { ctx: SettingsContext }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [verifyToken, setVerifyToken] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setVerifyToken(params.get("verify"));
    setResetToken(params.get("reset"));
  }, []);

  if (!ctx.signedIn) {
    return (
      <Panel title="Security" description="Sign in to change your password or verify your email.">
        <DisabledNotice>Sign in to manage security settings.</DisabledNotice>
      </Panel>
    );
  }

  async function changePassword() {
    setState("saving");
    setError(null);
    setNotice(null);
    const res = await api.post<{ changed: boolean }>("/api/auth/password", {
      currentPassword: current,
      newPassword: next,
    });
    if (res.ok) {
      const email = ctx.session?.user?.email;
      if (email) {
        const { signIn } = await import("next-auth/react");
        await signIn("credentials", { email, password: next, redirect: false });
      }
      setState("saved");
      setCurrent("");
      setNext("");
      setNotice("Password changed. Other devices have been signed out.");
    } else {
      setState("error");
      setError(
        res.error === "Invalid email or password."
          ? "Your current password is incorrect."
          : (res.error ?? "Could not change your password."),
      );
    }
  }

  async function completeReset() {
    if (!resetToken) return;
    setState("saving");
    setError(null);
    const res = await fetch("/api/auth/reset", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken, newPassword: next }),
    });
    if (res.ok) {
      setState("saved");
      setNotice("Password reset. You can now sign in with your new password.");
      setResetDone(true);
      setResetToken(null);
    } else {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setState("error");
      setError(body.error ?? "That reset link is invalid or has expired.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {verifyToken && (
        <Panel title="Verify your email">
          <PrimaryButton
            onClick={async () => {
              const r = await fetch("/api/auth/verify", {
                method: "PUT",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ token: verifyToken }),
              });
              setState(r.ok ? "saved" : "error");
              setError(r.ok ? null : "That verification link is invalid or has expired.");
              setNotice(r.ok ? "Email verified." : null);
            }}
          >
            Confirm email address
          </PrimaryButton>
          <SaveIndicator state={state} successMessage={notice ?? "Saved"} errorMessage={error ?? "Couldn't save"} />
          {notice && <p className="mt-2 text-caption text-frost" role="status">{notice}</p>}
          {error && <p className="mt-2 text-caption text-red-400" role="alert">{error}</p>}
        </Panel>
      )}

      {resetToken && !resetDone && (
        <Panel title="Set a new password" description="You opened a password-reset link.">
          <div className="max-w-sm">
            <Field label="New password" htmlFor="reset-new" hint="At least 8 characters; mix letters with numbers or symbols.">
              <TextInput id="reset-new" type="password" value={next} onChange={setNext} autoComplete="new-password" />
            </Field>
            <div className="mt-3 flex items-center gap-3">
              <PrimaryButton onClick={() => void completeReset()} loading={state === "saving"}>Set new password</PrimaryButton>
            </div>
            {error && <p className="mt-2 text-caption text-red-400">{error}</p>}
          </div>
        </Panel>
      )}

      <Panel title="Change password" description="Changing your password signs out your other devices.">
        <div className="grid max-w-md gap-4">
          <Field label="Current password" htmlFor="cur-pw">
            <TextInput id="cur-pw" type="password" value={current} onChange={setCurrent} autoComplete="current-password" />
          </Field>
          <Field label="New password" htmlFor="new-pw" hint="At least 8 characters; mix letters with numbers or symbols.">
            <TextInput id="new-pw" type="password" value={next} onChange={setNext} autoComplete="new-password" />
          </Field>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <PrimaryButton onClick={() => void changePassword()} loading={state === "saving"} disabled={!current || !next}>
            Update password
          </PrimaryButton>
          <SaveIndicator state={state} successMessage={notice ?? "Saved"} errorMessage={error ?? "Couldn't save"} />
        </div>
        {notice && <p className="mt-3 text-caption text-frost" role="status">{notice}</p>}
        {error && <p className="mt-3 text-caption text-red-400" role="alert">{error}</p>}
      </Panel>

      <ForgotPanel emailConfigured={ctx.capabilities.email} />
      <DangerZone />
    </div>
  );
}

function ForgotPanel({ emailConfigured }: { emailConfigured: boolean }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  if (!emailConfigured) {
    return (
      <Panel title="Forgot your password?">
        <DisabledNotice>
          Email delivery is not configured on this deployment, so password reset is
          unavailable. An administrator must configure email delivery to enable it.
        </DisabledNotice>
      </Panel>
    );
  }

  return (
    <Panel title="Forgot your password?" description="We'll email you a single-use link to set a new one.">
      <div className="max-w-sm">
        <Field label="Email" htmlFor="forgot-email">
          <TextInput id="forgot-email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        </Field>
        <div className="mt-3 flex items-center gap-3">
          <PrimaryButton
            disabled={!email}
            onClick={async () => {
              const r = await api.post("/api/auth/reset", { email });
              if (!r.ok) {
                toast.error(r.error ?? "Could not send the reset link. Try again later.");
                return;
              }
              setSent(true);
              toast.success("If that account exists, a reset link is on its way.");
            }}
          >
            Send reset link
          </PrimaryButton>
          {sent && <span className="text-caption text-frost" role="status">If that account exists, a link is on its way.</span>}
        </div>
      </div>
    </Panel>
  );
}

function DangerZone() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Panel title="Delete account" description="Permanently deletes your account and all stored watch data. This cannot be undone.">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="press rounded-[var(--radius-btn)] border border-red-500/50 px-4 py-2 text-meta text-red-400 hover:bg-red-500/10"
        >
          Delete my account…
        </button>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await api.del("/api/account");
              if (res.ok) {
                const { signOut } = await import("next-auth/react");
                toast.success("Account deleted.");
                await signOut({ redirectTo: "/" });
              } else {
                setBusy(false);
                toast.error(res.error ?? "Could not delete your account.");
              }
            }}
            className="press rounded-[var(--radius-btn)] bg-red-500/80 px-4 py-2 text-meta font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            {busy ? "Deleting…" : "Yes, delete everything"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className={GHOST_BUTTON}
          >
            Cancel
          </button>
        </div>
      )}
    </Panel>
  );
}
