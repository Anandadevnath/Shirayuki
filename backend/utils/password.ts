/**
 * Password hashing — Argon2id via @node-rs/argon2 (prebuilt N-API binary, no
 * node-gyp / build toolchain on Vercel). Verified working on this toolchain
 * before choosing it over the `bcryptjs` fallback (see backend/README.md).
 *
 * All hashes are Argon2id with library defaults (memory/iterations tuned by the
 * library for interactive logins).
 */

import { hash, verify } from "@node-rs/argon2";

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain); // argon2id by default
}

/**
 * Verify a password against a stored hash. Returns false (never throws) on a
 * malformed hash so a corrupt row can't crash the sign-in route.
 */
export async function verifyPassword(storedHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(storedHash, plain);
  } catch {
    return false;
  }
}
