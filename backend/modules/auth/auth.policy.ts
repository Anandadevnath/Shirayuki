/**
 * Auth policy — password strength, rate-limit configs, and the user-enumeration
 * rules. Kept leaf/pure so sign-in, register, password-change and reset share
 * ONE policy definition and the tests can pin it without a database.
 *
 * Leaf module: no imports — safe under `node --test`.
 */

export interface PasswordCheck {
  ok: boolean;
  /** Stable machine code (safe to surface), never echoes the password. */
  code?: "TOO_SHORT" | "TOO_LONG" | "TOO_SIMPLE" | "BREACHED_PATTERN";
  message?: string;
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

/** Patterns we reject: an all-same char, a single ascending/descending run. */
const SEQUENTIAL =
  "0123456789abcdefghijklmnopqrstuvwxyz";
const SEQUENTIAL_REVERSED = [...SEQUENTIAL].reverse().join("");

export function checkPasswordStrength(password: string): PasswordCheck {
  if (password.length < PASSWORD_MIN) {
    return { ok: false, code: "TOO_SHORT", message: `Password must be at least ${PASSWORD_MIN} characters.` };
  }
  if (password.length > PASSWORD_MAX) {
    return { ok: false, code: "TOO_LONG", message: `Password must be at most ${PASSWORD_MAX} characters.` };
  }
  // All identical characters.
  if (new Set(password).size === 1) {
    return { ok: false, code: "TOO_SIMPLE", message: "Password is too simple." };
  }
  const lower = password.toLowerCase();
  if (SEQUENTIAL.includes(lower) || SEQUENTIAL_REVERSED.includes(lower)) {
    return { ok: false, code: "BREACHED_PATTERN", message: "Password is too predictable." };
  }
  // Needs at least two distinct character classes.
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length < 12 && classes < 2) {
    return {
      ok: false,
      code: "TOO_SIMPLE",
      message: "Password must mix letters with numbers or symbols, or be at least 12 characters.",
    };
  }
  return { ok: true };
}

/**
 * The SINGLE failure message for credential sign-in. Identical whether the email
 * does not exist, the password is wrong, or the account has no password — so an
 * attacker cannot enumerate registered emails.
 */
export const GENERIC_AUTH_ERROR = "Invalid email or password.";

/** Generic response body for any credential sign-in failure. */
export function authFailure(): { error: string } {
  return { error: GENERIC_AUTH_ERROR };
}

/** Normalize an email for storage/lookup (lowercase, trimmed). */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Loose email shape check (the zod route schema enforces the full rule). */
export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Rate-limit buckets for the auth surface. */
export const AUTH_RATE_LIMITS = {
  /** Registrations per IP per hour. */
  register: { limit: 5, windowSeconds: 3600 },
  /** Credential sign-in attempts per IP per 15 min. */
  signIn: { limit: 10, windowSeconds: 900 },
  /** Password-reset requests per IP per hour. */
  resetRequest: { limit: 5, windowSeconds: 3600 },
  /** Reset/verification confirmations per IP per 15 min. */
  resetConfirm: { limit: 10, windowSeconds: 900 },
} as const;

export type AuthRateLimitScope = keyof typeof AUTH_RATE_LIMITS;
