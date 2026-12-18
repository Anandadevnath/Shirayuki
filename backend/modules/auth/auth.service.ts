/**
 * Auth service (§3): register, password change, reset, email verification.
 *
 * Never trusts a client-supplied user id — every method takes the authenticated
 * user id from the caller (which obtained it from `requireUser()`).
 *
 * Single-use tokens are stored ONLY as hashes; the plaintext is returned once
 * (to be emailed) and never persisted.
 */

import type { AuthRepo } from "../../repositories/auth.repo.ts";
import {
  checkPasswordStrength,
  normalizeEmail,
  type PasswordCheck,
} from "./auth.policy.ts";
import { hashPassword, verifyPassword } from "../../utils/password.ts";
import { sha256Hex, newOpaqueToken } from "../../utils/crypto.ts";

export class EmailTakenError extends Error {
  readonly code = "EMAIL_TAKEN";
  constructor() {
    super("An account with that email already exists.");
    this.name = "EmailTakenError";
  }
}
export class WeakPasswordError extends Error {
  readonly code = "WEAK_PASSWORD";
  readonly detail: PasswordCheck;
  constructor(detail: PasswordCheck) {
    super(detail.message ?? "Password is too weak.");
    this.name = "WeakPasswordError";
    this.detail = detail;
  }
}
export class InvalidCredentialsError extends Error {
  readonly code = "INVALID_CREDENTIALS";
  constructor() {
    super("Invalid email or password.");
    this.name = "InvalidCredentialsError";
  }
}

export interface AuthServiceDeps {
  repo: AuthRepo;
  now?: () => number;
}

export interface RegisterResult {
  userId: string;
}

const RESET_TTL_MS = 60 * 60 * 1000; // 1h
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export function createAuthService({ repo, now = Date.now }: AuthServiceDeps) {
  return {
    async register(input: { email: string; password: string; displayName?: string }): Promise<RegisterResult> {
      const check = checkPasswordStrength(input.password);
      if (!check.ok) throw new WeakPasswordError(check);

      const email = normalizeEmail(input.email);
      if (await repo.findUserByEmail(email)) throw new EmailTakenError();

      const passwordHash = await hashPassword(input.password);
      try {
        const user = await repo.createUser({ email, passwordHash, name: input.displayName ?? null });
        return { userId: user.id };
      } catch (err) {
        // A concurrent register can still race the unique constraint.
        if (isUniqueViolation(err)) throw new EmailTakenError();
        throw err;
      }
    },

    /** Credential check used by the Credentials provider. Null on any failure. */
    async verifyCredentials(email: string, password: string): Promise<{ userId: string } | null> {
      const user = await repo.findUserByEmail(normalizeEmail(email));
      if (!user?.passwordHash) return null;
      const ok = await verifyPassword(user.passwordHash, password);
      return ok ? { userId: user.id } : null;
    },

    /**
     * Change password (authenticated). Requires the CURRENT password. Returns
     * nothing; the route bumps the session epoch to invalidate other sessions.
     */
    async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
      const user = await repo.findUserById(userId);
      if (!user?.passwordHash) throw new InvalidCredentialsError();
      const ok = await verifyPassword(user.passwordHash, currentPassword);
      if (!ok) throw new InvalidCredentialsError();

      const check = checkPasswordStrength(newPassword);
      if (!check.ok) throw new WeakPasswordError(check);

      await repo.updatePassword(userId, await hashPassword(newPassword));
    },

    /**
     * Request a reset. Returns the plaintext token (to email) or null when the
     * email is unknown — callers must return the SAME response either way (no
     * enumeration).
     */
    async requestPasswordReset(email: string): Promise<{ token: string; userId: string } | null> {
      const user = await repo.findUserByEmail(normalizeEmail(email));
      if (!user) return null;
      const token = newOpaqueToken(32);
      await repo.createResetToken(user.id, sha256Hex(token), new Date(now() + RESET_TTL_MS));
      return { token, userId: user.id };
    },

    /** Confirm a reset. Token is single-use + expiring. Returns the user id. */
    async confirmPasswordReset(token: string, newPassword: string): Promise<{ userId: string }> {
      const check = checkPasswordStrength(newPassword);
      if (!check.ok) throw new WeakPasswordError(check);

      const row = await repo.findResetToken(sha256Hex(token));
      if (!row || row.usedAt !== null || row.expires.getTime() <= now()) {
        throw new InvalidCredentialsError();
      }
      await repo.updatePassword(row.userId, await hashPassword(newPassword));
      await repo.consumeResetToken(row.id);
      return { userId: row.userId };
    },

    async requestEmailVerification(userId: string): Promise<{ token: string }> {
      const token = newOpaqueToken(32);
      await repo.createVerificationToken(userId, sha256Hex(token), new Date(now() + VERIFY_TTL_MS));
      return { token };
    },

    async confirmEmailVerification(token: string): Promise<{ userId: string }> {
      const row = await repo.findVerificationToken(sha256Hex(token));
      if (!row || row.usedAt !== null || row.expires.getTime() <= now()) {
        throw new InvalidCredentialsError();
      }
      await repo.setEmailVerified(row.userId);
      await repo.consumeVerificationToken(row.id);
      return { userId: row.userId };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "P2002";
}
