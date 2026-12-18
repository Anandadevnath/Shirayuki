import { test } from "node:test";
import assert from "node:assert/strict";

import { createAuthService, EmailTakenError, WeakPasswordError, InvalidCredentialsError } from "./auth.service.ts";
import type { AuthRepo, AuthUserRow, TokenRow } from "../../repositories/auth.repo.ts";

/** In-memory auth repo double. */
function fakeAuthRepo(): AuthRepo {
  const users = new Map<string, AuthUserRow>();
  const byEmail = new Map<string, string>();
  const reset = new Map<string, TokenRow>();
  const verify = new Map<string, TokenRow>();
  let seq = 0;
  return {
    async findUserByEmail(email) {
      const id = byEmail.get(email);
      return id ? users.get(id)! : null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async createUser(data) {
      if (byEmail.has(data.email)) {
        const e = new Error("unique") as Error & { code: string };
        e.code = "P2002";
        throw e;
      }
      const id = `u${++seq}`;
      const row: AuthUserRow = {
        id,
        email: data.email,
        emailVerified: null,
        name: data.name,
        image: null,
        passwordHash: data.passwordHash,
        sessionEpoch: 0,
        createdAt: new Date(),
      };
      users.set(id, row);
      byEmail.set(data.email, id);
      return row;
    },
    async updatePassword(userId, passwordHash) {
      const u = users.get(userId)!;
      users.set(userId, { ...u, passwordHash });
    },
    async setEmailVerified(userId) {
      const u = users.get(userId)!;
      users.set(userId, { ...u, emailVerified: new Date() });
    },
    async createResetToken(userId, tokenHash, expires) {
      reset.set(tokenHash, { id: `r${++seq}`, userId, tokenHash, expires, usedAt: null });
    },
    async findResetToken(tokenHash) {
      return reset.get(tokenHash) ?? null;
    },
    async consumeResetToken(id) {
      for (const [k, v] of reset) if (v.id === id) reset.set(k, { ...v, usedAt: new Date() });
    },
    async createVerificationToken(userId, tokenHash, expires) {
      verify.set(tokenHash, { id: `v${++seq}`, userId, tokenHash, expires, usedAt: null });
    },
    async findVerificationToken(tokenHash) {
      return verify.get(tokenHash) ?? null;
    },
    async consumeVerificationToken(id) {
      for (const [k, v] of verify) if (v.id === id) verify.set(k, { ...v, usedAt: new Date() });
    },
  };
}

let clock = 1_000_000;
const svc = () => createAuthService({ repo: fakeAuthRepo(), now: () => clock });

test("register then find by email", async () => {
  const s = svc();
  const { userId } = await s.register({ email: "A@B.com", password: "Shirayuki42" });
  assert.ok(userId);
});

test("register normalizes the email (no case/whitespace dupes)", async () => {
  const s = svc();
  await s.register({ email: "A@B.com", password: "Shirayuki42" });
  await assert.rejects(() => s.register({ email: " a@b.com ", password: "Shirayuki42" }), EmailTakenError);
});

test("duplicate email → EmailTakenError (route maps to 409)", async () => {
  const s = svc();
  await s.register({ email: "x@y.com", password: "Shirayuki42" });
  await assert.rejects(() => s.register({ email: "x@y.com", password: "Other-pass9" }), EmailTakenError);
});

test("weak password rejected at register", async () => {
  const s = svc();
  await assert.rejects(() => s.register({ email: "z@y.com", password: "short1" }), WeakPasswordError);
});

test("verifyCredentials succeeds with the right password only", async () => {
  const s = svc();
  await s.register({ email: "c@d.com", password: "Shirayuki42" });
  assert.ok(await s.verifyCredentials("c@d.com", "Shirayuki42"));
  assert.equal(await s.verifyCredentials("c@d.com", "wrong-password"), null);
  assert.equal(await s.verifyCredentials("nobody@d.com", "Shirayuki42"), null);
});

test("changePassword requires the correct current password", async () => {
  const s = svc();
  const { userId } = await s.register({ email: "e@f.com", password: "Shirayuki42" });
  await assert.rejects(() => s.changePassword(userId, "nope", "NewPass-99"), InvalidCredentialsError);
  await s.changePassword(userId, "Shirayuki42", "NewPass-99");
  assert.ok(await s.verifyCredentials("e@f.com", "NewPass-99"));
});

test("changePassword rejects a weak new password", async () => {
  const s = svc();
  const { userId } = await s.register({ email: "g@h.com", password: "Shirayuki42" });
  await assert.rejects(() => s.changePassword(userId, "Shirayuki42", "short"), WeakPasswordError);
});

test("reset request returns a token, confirmation is single-use", async () => {
  const s = svc();
  await s.register({ email: "i@j.com", password: "Shirayuki42" });
  const req = await s.requestPasswordReset("i@j.com");
  assert.ok(req?.token);
  await s.confirmPasswordReset(req!.token, "Reset-Pass-77");
  assert.ok(await s.verifyCredentials("i@j.com", "Reset-Pass-77"));
  // Replaying the same token fails.
  await assert.rejects(() => s.confirmPasswordReset(req!.token, "Another-Pass-88"), InvalidCredentialsError);
});

test("reset token expires", async () => {
  const s = svc();
  await s.register({ email: "k@l.com", password: "Shirayuki42" });
  const req = await s.requestPasswordReset("k@l.com");
  clock += 2 * 60 * 60 * 1000; // > 1h
  await assert.rejects(() => s.confirmPasswordReset(req!.token, "Reset-Pass-77"), InvalidCredentialsError);
});

test("reset request for an unknown email returns null (no enumeration)", async () => {
  const s = svc();
  assert.equal(await s.requestPasswordReset("ghost@nowhere.com"), null);
});

test("email verification is single-use and marks the account verified", async () => {
  const repo = fakeAuthRepo();
  const s = createAuthService({ repo, now: () => clock });
  const { userId } = await s.register({ email: "m@n.com", password: "Shirayuki42" });
  const { token } = await s.requestEmailVerification(userId);
  await s.confirmEmailVerification(token);
  assert.ok((await repo.findUserById(userId))!.emailVerified);
  await assert.rejects(() => s.confirmEmailVerification(token), InvalidCredentialsError);
});

test("an unknown reset token is rejected", async () => {
  const s = svc();
  await assert.rejects(() => s.confirmPasswordReset("not-a-real-token", "Reset-Pass-77"), InvalidCredentialsError);
});
