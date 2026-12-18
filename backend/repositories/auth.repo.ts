/**
 * Auth data access (§3). Prisma wrapper behind a narrow interface so the auth
 * service is unit-testable with a fake.
 */

import type { PrismaClient } from "@/lib/db";

export interface AuthUserRow {
  id: string;
  email: string;
  emailVerified: Date | null;
  name: string | null;
  image: string | null;
  passwordHash: string | null;
  sessionEpoch: number;
  createdAt: Date;
}

export interface TokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expires: Date;
  usedAt: Date | null;
}

export interface AuthRepo {
  findUserByEmail(email: string): Promise<AuthUserRow | null>;
  findUserById(id: string): Promise<AuthUserRow | null>;
  createUser(data: { email: string; passwordHash: string; name: string | null }): Promise<AuthUserRow>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
  setEmailVerified(userId: string): Promise<void>;
  // reset tokens
  createResetToken(userId: string, tokenHash: string, expires: Date): Promise<void>;
  findResetToken(tokenHash: string): Promise<TokenRow | null>;
  consumeResetToken(id: string): Promise<void>;
  // verification tokens
  createVerificationToken(userId: string, tokenHash: string, expires: Date): Promise<void>;
  findVerificationToken(tokenHash: string): Promise<TokenRow | null>;
  consumeVerificationToken(id: string): Promise<void>;
}

export function createAuthRepo(db: PrismaClient): AuthRepo {
  return {
    async findUserByEmail(email) {
      return (await db.user.findUnique({ where: { email } })) as AuthUserRow | null;
    },
    async findUserById(id) {
      return (await db.user.findUnique({ where: { id } })) as AuthUserRow | null;
    },
    async createUser(data) {
      return (await db.user.create({ data })) as AuthUserRow;
    },
    async updatePassword(userId, passwordHash) {
      await db.user.update({ where: { id: userId }, data: { passwordHash } });
    },
    async setEmailVerified(userId) {
      await db.user.update({ where: { id: userId }, data: { emailVerified: new Date() } });
    },
    async createResetToken(userId, tokenHash, expires) {
      await db.passwordResetToken.create({ data: { userId, tokenHash, expires } });
    },
    async findResetToken(tokenHash) {
      return (await db.passwordResetToken.findUnique({ where: { tokenHash } })) as TokenRow | null;
    },
    async consumeResetToken(id) {
      await db.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
    },
    async createVerificationToken(userId, tokenHash, expires) {
      await db.emailVerificationToken.create({ data: { userId, tokenHash, expires } });
    },
    async findVerificationToken(tokenHash) {
      return (await db.emailVerificationToken.findUnique({ where: { tokenHash } })) as TokenRow | null;
    },
    async consumeVerificationToken(id) {
      await db.emailVerificationToken.update({ where: { id }, data: { usedAt: new Date() } });
    },
  };
}
