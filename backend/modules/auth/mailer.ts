/**
 * Outbound email — used ONLY for password reset + email verification, and ONLY
 * when a mail env is configured (§3). When absent, callers must show an explicit
 * "email delivery not configured" state; this module never pretends to send.
 *
 * Providers: SMTP_URL (nodemailer-compatible) or RESEND_API_KEY. We keep the
 * send call behind a small interface so tests can inject a fake.
 *
 * Leaf-ish module: reads env, performs transport I/O only inside `send()`.
 */

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export function isEmailDeliveryConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_URL) || Boolean(env.RESEND_API_KEY);
}

/** Thrown when a caller tries to send without configured mail delivery. */
export class EmailNotConfiguredError extends Error {
  readonly code = "EMAIL_NOT_CONFIGURED";
  constructor() {
    super("Email delivery is not configured (set SMTP_URL or RESEND_API_KEY).");
    this.name = "EmailNotConfiguredError";
  }
}

/** Resend HTTP API (no SDK — a single POST keeps the dependency surface small). */
function createResendMailer(apiKey: string, from: string): Mailer {
  return {
    async send(message) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text, html: message.html }),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Resend send failed: ${res.status}`);
    },
  };
}

/**
 * Resolve the configured mailer, or throw {@link EmailNotConfiguredError}.
 * SMTP_URL support is documented as a self-host option; in the keyless/serverless
 * tier Resend is the practical transport. We default to Resend when its key is
 * present, otherwise require SMTP (a future nodemailer adapter).
 */
export function getMailer(env: Record<string, string | undefined> = process.env): Mailer {
  const from = env.EMAIL_FROM ?? "Shirayuki <no-reply@localhost>";
  if (env.RESEND_API_KEY) return createResendMailer(env.RESEND_API_KEY, from);
  if (env.SMTP_URL) {
    // SMTP is configured but this build ships no SMTP transport; fail loudly
    // rather than silently dropping mail, so the README's promise stays honest.
    return {
      async send() {
        throw new Error("SMTP transport not implemented in this build; use RESEND_API_KEY.");
      },
    };
  }
  throw new EmailNotConfiguredError();
}

/** Compose the reset email body (no secrets beyond the single-use token link). */
export function buildResetEmail(to: string, resetUrl: string): MailMessage {
  return {
    to,
    subject: "Reset your Shirayuki password",
    text: `Someone requested a password reset for your Shirayuki account.\n\nOpen this link to set a new password (expires in 1 hour):\n${resetUrl}\n\nIf you didn't request this, you can ignore this email.`,
    html: `<p>Someone requested a password reset for your Shirayuki account.</p><p><a href="${resetUrl}">Set a new password</a> (expires in 1 hour).</p><p>If you didn't request this, ignore this email.</p>`,
  };
}

export function buildVerificationEmail(to: string, verifyUrl: string): MailMessage {
  return {
    to,
    subject: "Verify your Shirayuki email",
    text: `Confirm your email address for Shirayuki:\n\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Confirm your email address for Shirayuki:</p><p><a href="${verifyUrl}">Verify email</a> (expires in 24 hours).</p>`,
  };
}
