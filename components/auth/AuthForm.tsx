"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/components/settings/api";
import { Field, TextInput, PrimaryButton } from "@/components/settings/primitives";
import { toast, useToastOn } from "@/lib/stores/toast";
import { safeNext } from "@/lib/auth/safe-next";

type Mode = "in" | "up" | "forgot";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthForm({ next, initialMode = "in" }: { next: string; initialMode?: Mode }) {
  const target = safeNext(next);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [capsReady, setCapsReady] = useState(false);
  useToastOn(error, "error");
  useToastOn(notice, "success");

  useEffect(() => {
    let off = false;
    fetch("/api/capabilities", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((c: { email?: boolean } | null) => {
        if (!off) setEmailEnabled(Boolean(c?.email));
      })
      .catch(() => {})
      .finally(() => {
        if (!off) setCapsReady(true);
      });
    return () => {
      off = true;
    };
  }, []);

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
    setNotice(null);
    setConfirm("");
  }

  async function submit() {
    setError(null);
    setNotice(null);
    if (!EMAIL_RE.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode === "forgot") {
      setBusy(true);
      const r = await api.post("/api/auth/reset", { email });
      setBusy(false);
      if (!r.ok) {
        setError(r.error ?? "Could not send the reset link. Try again later.");
        return;
      }
      toast.success("If that account exists, a reset link is on its way.");
      switchMode("in");
      return;
    }
    if (mode === "up" && password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "up") {
        const reg = await api.post<{ userId: string }>("/api/auth/register", { email, password });
        if (!reg.ok) {
          setError(reg.error ?? "Could not create your account.");
          return;
        }
        setNotice("Account created. Signing you in…");
      }
      const csrfRes = await fetch("/api/auth/csrf", { credentials: "same-origin" });
      const { csrfToken } = (await csrfRes.json()) as { csrfToken: string };
      const res = await fetch("/api/auth/callback/credentials", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email, password, csrfToken, callbackUrl: target }),
      });
      if (!res.ok || /[?&]error=/.test(res.url)) {
        setNotice(null);
        setError(
          res.status === 429
            ? "Too many attempts. Please wait a few minutes and try again."
            : res.status >= 500
              ? "Server error. Please try again in a moment."
              : "Invalid email or password.",
        );
        return;
      }
      setNotice("Signed in. Redirecting…");
      window.location.assign(target);
      return;
    } catch {
      setNotice(null);
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "in" ? "Welcome back" : mode === "up" ? "Create your account" : "Reset your password";
  const lede =
    mode === "in"
      ? "Sign in to continue watching and sync your lists."
      : mode === "up"
        ? "Save your progress and watchlist across every device."
        : "Enter your email and we'll send a single-use reset link.";

  return (
    <div className="glass w-full max-w-md rounded-[var(--radius-lg)] border border-line/60 p-6 sm:p-8">
      <h1 className="text-title font-semibold text-snow">{title}</h1>
      <p className="mt-1 text-caption text-faint">{lede}</p>

      <form
        className="mt-6 flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field label="Email" htmlFor="auth-email">
          <TextInput id="auth-email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        </Field>
        {mode !== "forgot" && (
          <Field
            label="Password"
            htmlFor="auth-password"
            hint={mode === "up" ? "At least 8 characters; mix letters with numbers or symbols." : undefined}
          >
            <TextInput
              id="auth-password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === "up" ? "new-password" : "current-password"}
            />
          </Field>
        )}
        {mode === "up" && (
          <Field label="Confirm password" htmlFor="auth-confirm">
            <TextInput id="auth-confirm" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          </Field>
        )}
        {error && (
          <p className="text-caption text-red-400" role="alert">
            {error}
          </p>
        )}
        {mode === "in" && emailEnabled && (
          <button
            type="button"
            onClick={() => switchMode("forgot")}
            className="self-start text-caption text-muted transition-colors hover:text-frost"
          >
            Forgot password?
          </button>
        )}
        {mode === "in" && capsReady && !emailEnabled && (
          <p className="text-[11px] text-faint">
            Password reset by email isn&apos;t available on this site, so keep your password safe.
          </p>
        )}
        <PrimaryButton
          type="submit"
          loading={busy}
          loadingLabel={mode === "in" ? "Signing in…" : mode === "up" ? "Creating account…" : "Sending…"}
        >
          {mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}
        </PrimaryButton>
      </form>

      {mode !== "forgot" && (
        <ul className="mt-6 grid gap-1.5 border-t border-line/50 pt-4 text-caption text-faint">
          <li>Continue Watching follows you across devices</li>
          <li>Watchlist and progress saved to your account</li>
          <li>Optional AniList and MyAnimeList sync</li>
        </ul>
      )}

      <p className="mt-6 text-center text-caption text-muted">
        {mode === "in" ? (
          <>
            New here?{" "}
            <button type="button" onClick={() => switchMode("up")} className="text-frost hover:underline">
              Create an account
            </button>
          </>
        ) : (
          <>
            {mode === "up" ? "Already have an account?" : "Remembered it?"}{" "}
            <button type="button" onClick={() => switchMode("in")} className="text-frost hover:underline">
              Sign in
            </button>
          </>
        )}
      </p>
      {mode === "up" && (
        <p className="mt-3 text-center text-[11px] text-faint">
          By creating an account you agree to the <Link href="/terms" className="underline">Terms</Link> and{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      )}
    </div>
  );
}
