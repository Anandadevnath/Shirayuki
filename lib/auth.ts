/**
 * Auth.js (next-auth v5) instance. Credentials provider (email + password) with
 * JWT sessions; AniList is a SEPARATE linked OAuth connection, never a login
 * identity (§Decisions 1).
 *
 * Runtime: this module pulls Prisma + Argon2, so any route/file that imports it
 * MUST run on the Node runtime (`export const runtime = "nodejs"`), never edge.
 *
 * Graceful degradation: when the DB or AUTH_SECRET is missing, the instance
 * still constructs but `session()` always returns null — routes surface an
 * explicit "auth not configured" state rather than crashing.
 */

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";

import { getDb, isDbConfigured } from "./db";
import { verifyPassword } from "@/backend/utils/password";
import { normalizeEmail } from "@/backend/modules/auth/auth.policy";
import { isEmailDeliveryConfigured } from "@/backend/modules/auth/mailer";
import { markSessionEpoch, SESSION_EPOCH_CLAIM } from "@/backend/modules/auth/session-epoch";

const authSecret = process.env.AUTH_SECRET;

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: authSecret,
  // JWT sessions keep the hot path DB-free for reads; the adapter is still
  // wired so Auth.js can persist accounts/sessions when it needs to.
  session: { strategy: "jwt" },
  trustHost: true,
  adapter: isDbConfigured() ? (PrismaAdapter(getDb()) as Adapter) : undefined,
  pages: {
    signIn: "/settings?tab=account",
    error: "/settings?tab=account",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!isDbConfigured()) return null;
        const email = typeof credentials?.email === "string" ? normalizeEmail(credentials.email) : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        if (!email || !password) return null;

        const db = getDb();
        const user = await db.user.findUnique({ where: { email } });
        // Same failure shape whether the user is missing or the password is
        // wrong → no enumeration. Always run a verify to blunt timing attacks.
        if (!user?.passwordHash) {
          await verifyPassword(
            "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            password,
          );
          return null;
        }
        const okPw = await verifyPassword(user.passwordHash, password);
        if (!okPw) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          // Custom claim carrying the current session epoch so a password change
          // can invalidate older JWTs (see session-epoch.ts).
          [SESSION_EPOCH_CLAIM]: await markSessionEpoch(user.id),
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = (user as { id: string }).id;
        // Persist the display fields into the JWT — with JWT sessions the
        // session is rebuilt from the token on every request, so anything not
        // stored here is lost after sign-in (name/image would come back
        // undefined and the nav/⌘ account affordance would fall back to
        // generic text).
        token.name = user.name ?? token.name ?? null;
        token.email = user.email ?? token.email ?? null;
        token.picture = (user as { image?: string | null }).image ?? token.picture ?? null;
        const epoch = (user as Record<string, unknown>)[SESSION_EPOCH_CLAIM];
        if (typeof epoch === "number") token.epoch = epoch;
      }
      // Allow a profile edit in the settings UI to refresh the token without a
      // full re-login (client calls update() with { name, image }).
      if (trigger === "update" && session) {
        const s = session as { name?: string | null; image?: string | null };
        if (s.name !== undefined) token.name = s.name;
        if (s.image !== undefined) token.picture = s.image;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.name = (token.name as string | null | undefined) ?? null;
        session.user.email = (token.email as string | null | undefined) ?? session.user.email ?? null;
        session.user.image = (token.picture as string | null | undefined) ?? null;
        (session.user as { epoch?: number }).epoch =
          typeof token.epoch === "number" ? token.epoch : undefined;
      }
      return session;
    },
  },
});

/** True when Auth.js has everything it needs to actually authenticate. */
export function isAuthConfigured(): boolean {
  return isDbConfigured() && Boolean(authSecret);
}

/** Exposed for the settings UI capability panel. */
export function isEmailConfigured(): boolean {
  return isEmailDeliveryConfigured();
}
