interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export function isEmailDeliveryConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SMTP_URL) || Boolean(env.RESEND_API_KEY);
}

class EmailNotConfiguredError extends Error {
  readonly code = "EMAIL_NOT_CONFIGURED";
  constructor() {
    super("Email delivery is not configured (set SMTP_URL or RESEND_API_KEY).");
    this.name = "EmailNotConfiguredError";
  }
}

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

export function getMailer(env: Record<string, string | undefined> = process.env): Mailer {
  const from = env.EMAIL_FROM ?? "Shirayuki <no-reply@localhost>";
  if (env.RESEND_API_KEY) return createResendMailer(env.RESEND_API_KEY, from);
  if (env.SMTP_URL) {
    return {
      async send() {
        throw new Error("SMTP transport not implemented in this build; use RESEND_API_KEY.");
      },
    };
  }
  throw new EmailNotConfiguredError();
}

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
