export interface PasswordCheck {
  ok: boolean;
  code?: "TOO_SHORT" | "TOO_LONG" | "TOO_SIMPLE" | "BREACHED_PATTERN";
  message?: string;
}

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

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
  if (new Set(password).size === 1) {
    return { ok: false, code: "TOO_SIMPLE", message: "Password is too simple." };
  }
  const lower = password.toLowerCase();
  if (SEQUENTIAL.includes(lower) || SEQUENTIAL_REVERSED.includes(lower)) {
    return { ok: false, code: "BREACHED_PATTERN", message: "Password is too predictable." };
  }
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

export const GENERIC_AUTH_ERROR = "Invalid email or password.";

export function authFailure(): { error: string } {
  return { error: GENERIC_AUTH_ERROR };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function looksLikeEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export const AUTH_RATE_LIMITS = {
  register: { limit: 5, windowSeconds: 3600 },
  signIn: { limit: 10, windowSeconds: 900 },
  resetRequest: { limit: 5, windowSeconds: 3600 },
  resetConfirm: { limit: 10, windowSeconds: 900 },
} as const;
