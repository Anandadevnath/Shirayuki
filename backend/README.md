# Shirayuki backend

Per-user accounts, persisted settings, cloud watch history + resume, automatic
episode tracking, watchlist management, and an AniList OAuth integration with
a durable sync queue.

Everything here is **optional**: browsing and playback work with none of it
configured. Each feature degrades to an explicit "not configured" state rather
than crashing (see [Graceful degradation](#graceful-degradation)).

## Architecture

```
app/api/**            Next.js route handlers (thin) — all `runtime = "nodejs"`
  auth/…              register, password, reset, verify, [...nextauth]
  settings/…          profile, settings, export
  history/…           progress, list, mark-watched, delete
  watchlist/…         list/add/update/remove
  notifications/…     preferences + records
  integrations/anilist/…      connect, callback, status, sync, map, disconnect
  import/preview|apply
  cron/sync-jobs      CRON_SECRET-guarded queue drain
  account             account deletion
  capabilities        public boolean capability probe

backend/
  config/             capabilities (env probing), constants (tunables)
  modules/
    auth/             policy, service, mailer, session-epoch
    settings/         settings.service, import.rules
    playback/         playback.rules (pure), playback.service
    watch-history/    (via repositories/history.repo)
    watchlist/        watchlist.rules (pure), watchlist.service
    notifications/    (via routes + repositories)
    integrations/anilist/      oauth, client, match, status, mapping, sync
  repositories/       Prisma data access (one file per aggregate)
  services/           session (requireUser), http (route helpers)
  jobs/               sync-queue (pure), sync-queue.prisma, enqueue, drain, worker.mjs
  schemas/            zod request/response schemas, serialize (DTO chokepoint)
  utils/              crypto (AES-256-GCM + HMAC), password (argon2id)
  README.md

lib/
  db.ts               Prisma singleton (driver adapter) — app's only Prisma import
  auth.ts             Auth.js v5 instance
  tracking/client.ts  client-side tracking layer (local-first + server mirror)
prisma/
  schema.prisma       models
  migrations/         SQL (incl. hand-written partial unique indexes)
prisma.config.ts      CLI datasource (DIRECT_URL)
```

### Design rules

- **Route handlers are thin.** They validate with zod, resolve the user, and
  call a service. Business logic lives in `backend/modules/*`.
- **`requireUser()` is the only source of identity.** No route ever accepts a
  user id from the request body.
- **Pure logic is separated from I/O.** `*.rules.ts` / `*.match.ts` / `*.policy.ts`
  modules have no DB or provider imports, so they are unit-tested directly via
  `node --test`. Services are thin shells over a repository interface.
- **`backend/schemas/serialize.ts` is the only place DB rows become client
  objects**, guaranteeing `passwordHash`, encrypted tokens, and token hashes
  never leak.

## Running tests

```bash
npm test                      # lib + app + backend, 250+ tests
node --test backend/jobs/sync-queue.test.ts   # one file
```

Backend tests run under Node's native type-stripping (`node --test`), so **leaf
modules import siblings with an explicit `.ts` extension** (`./x.ts`); `@/*`
aliases and extensionless imports do not resolve under `node --test`. Keep pure
logic free of `@/` imports so it stays testable. TypeScript **parameter
properties** (`constructor(public x: T)`) are unsupported in strip-only mode —
assign fields explicitly.

## Models

| Model | Purpose | Key constraint |
|---|---|---|
| `User` | Account (+ Argon2id `passwordHash`, `sessionEpoch`) | unique `email` |
| `Account`/`Session`/`VerificationToken` | Auth.js adapter tables | — |
| `PasswordResetToken`/`EmailVerificationToken` | Single-use tokens (store **hash** only) | unique `tokenHash` |
| `UserSettings` | All prefs (profile, playback, general, tracking, notifications) | PK = `userId`, lazily seeded |
| `WatchHistoryEntry` | Continue-watching summary, one per title | unique `[userId, animeId]` |
| `EpisodeProgress` | Fine-grained resume + completion | unique `[userId, episodeId]` |
| `WatchlistEntry` | My List + status + watched count | unique `[userId, animeId]` |
| `TrackerConnection` | AniList OAuth (encrypted tokens at rest) | unique `[userId, provider]` |
| `AnimeMapping` | Candidate/verified AniList identity | unique `[providerId, anilistId]` + 2 partial indexes |
| `SyncJob` | Durable sync queue | unique `idempotencyKey` |
| `SyncEvent` | Sync audit log | — |
| `NotificationPreference`/`NotificationRecord` | Notification prefs/records | PK = `userId` |
| `ImportToken` | Single-use import preview token | unique `tokenHash` |

### Migrations

```bash
npx prisma migrate dev       # local: create + apply
npx prisma migrate deploy    # production: apply committed migrations
npm run db:generate          # regenerate the client (also runs in `npm run build`)
```

`DATABASE_URL` is the **pooled** runtime URL; `DIRECT_URL` is the non-pooled URL
used by `prisma migrate` (configured in `prisma.config.ts`, not the schema —
Prisma 7 moved connection URLs out of `schema.prisma`). Prisma 7 also uses a
**driver adapter** (`@prisma/adapter-pg`) at runtime; see `lib/db.ts`.

**Two partial unique indexes are hand-written** in
`prisma/migrations/*/migration.sql` because Prisma's schema DSL cannot express
them: one verified mapping per `providerId`, and one verified provider per
`anilistId` (both `WHERE status = 'VERIFIED'`). Do not remove them.

## Authentication

Auth.js v5, Prisma adapter, **Credentials** provider (email + password),
**JWT** sessions, `AUTH_SECRET`. Argon2id via `@node-rs/argon2` (prebuilt N-API
binary — no `node-gyp`, chosen over `bcryptjs` after verifying it loads on the
deploy toolchain). All auth route handlers and `lib/auth.ts` are `runtime =
"nodejs"` (Prisma + Argon2 cannot run on edge).

- **Register** — `POST /api/auth/register` (rate-limited per IP; weak password
  → 422; duplicate email → 409).
- **Sign in** — Auth.js Credentials `authorize`; failures are constant-shape
  (`"Invalid email or password."`) so accounts cannot be enumerated. A dummy
  Argon2 verify runs even when the user is missing, to blunt timing attacks.
- **Change password** — `POST /api/auth/password` (requires the current
  password; bumps `User.sessionEpoch` so other JWTs are rejected).
- **Password reset** — `POST /api/auth/reset` (request) + `PUT` (confirm).
  Gated behind configured email delivery.
- **Email verification** — `POST`/`PUT /api/auth/verify`. Same gating.
- **Account deletion** — `DELETE /api/account` (revokes AniList, deletes tracking
  data, then the user; cascades remove the rest).

### Session invalidation

JWT sessions carry a `sessionEpoch` snapshot. `requireUser()` rejects a token
whose epoch no longer matches `User.sessionEpoch`. A password change bumps the
epoch → all other sessions are invalidated; the current one must re-authenticate.

### Email-gated flows (honest by design)

Password reset and email verification require `RESEND_API_KEY` (or `SMTP_URL`).
When neither is set, the routes return **503 `EMAIL_NOT_CONFIGURED`** and the UI
renders a visible "email delivery not configured" state — a form that silently
does nothing is never shown.

## Settings

`UserSettings` holds profile, playback, general, tracking and notification
preferences with sane bounds (zod) and defaults (**completion threshold 80%**).
The row is **seeded lazily on first read**, so no account row is required up
front. `GET/PATCH /api/settings` and `GET/PATCH /api/settings/profile`.

- Protected fields (`userId`, `createdAt`, `emailVerified`, …) are not writable.
- `username` is unique; a conflict returns 409 (the DB constraint is the arbiter).
- Avatar is an **external URL string only** (no object storage exists yet —
  documented as future work). Empty strings normalise to `null`.

## Playback tracking & completion

- `POST /api/history/progress` upserts the resume position with a **server-side
  monotonic guard**: a stale backwards write (older `updatedAt`) is ignored;
  a newer write that deliberately seeks back wins.
- Completion = `positionSec / durationSec >= threshold`, only when the duration
  is **reliable** (≥ 60 s — short previews/specials never auto-complete).
- **Idempotent**: a completion event id (`userId:episodeId:floor(position)`) is
  unique, so replays don't double-count; an already-completed episode stays
  completed through a rewatch.
- `POST /api/history/episode/watched` is an idempotent manual mark.
- Only **provider-stable ids** are stored (anime slug + opaque episode id).
  Stream URLs, signed media URLs and provider credentials are never stored.

## Watchlist

`GET/POST /api/watchlist`, `PATCH/DELETE /api/watchlist/:animeId`. Auto-management
(opt-in via `UserSettings.autoManageWatchlist`): first playback → `WATCHING`;
each completion increments `watchedEpisodes`; a series is auto-completed **only**
when the total is known and every episode is watched (ongoing/unknown-length
titles never auto-complete). A **manual** status change sets
`statusSource = MANUAL` and is never overwritten by a later auto event.

## AniList

`backend/modules/integrations/anilist/`.

- **OAuth 2.0 authorization-code, NO PKCE.** AniList's flow is simpler than
  a fully server-side redirect to `anilist.co/api/v2/oauth/authorize`, a
  server-side code exchange (JSON body) at `anilist.co/api/v2/oauth/token`, and
  no `code_challenge`. The browser never talks to anilist.co (the app's CSP is
  `connect-src 'self'`). `state` rides in an encrypted httpOnly cookie and is
  validated on callback.
- **Token storage**: the access token is AES-256-GCM encrypted with
  `TOKEN_ENCRYPTION_KEY`. AniList issues long-lived tokens (~1 year) and has no
  refresh grant, so an expired token means "reconnect required" (the connection
  is marked `revoked` and the UI shows a reconnect state).
- **API**: GraphQL at `https://graphql.anilist.co`. Search uses `Page.media`;
  writes use the `SaveMediaListEntry` mutation.
- **Identity mapping**: the provider detail payload has **no AniList id**, so
  identity is resolved by searching AniList's `Media` and scoring candidates on
  title (including AniList alt titles) / format / year(±1). Auto-verify happens
  **only** for a single HIGH-confidence, unambiguous result with no conflicting
  verified binding; otherwise candidates are stored for the user to confirm.
  Remakes/sequels/specials stay distinct. Uniqueness is enforced by
  `unique([providerId, anilistId])` plus the two **partial unique indexes**
  (§Models).
- **Sync** pushes only `status` and `progress`. Score, notes and private flags
  are never touched. A GraphQL error throws → the job retries rather than
  reporting false success. Terminal statuses (`COMPLETED`/`DROPPED`/`PAUSED`)
  are never auto-downgraded (the sync reads AniList's current status first).
- **Status vocabulary**: AniList's `MediaListStatus` enum is
  `CURRENT|PLANNING|COMPLETED|DROPPED|PAUSED|REPEATING` (mapped from our
  `WATCHING|PLANNING|COMPLETED|ON_HOLD|DROPPED`).
- **Limitations (honest):** there is **no real-time two-way sync**. AniList
  changes are not pulled back automatically; sync is one-way (Shirayuki →
  AniList) plus a manual "Sync now". Failures back off and retry; an expired
  token requires reconnecting.

### AniList app setup

1. Create an AniList developer app (`https://anilist.co/settings/developer` →
   **Create New Client**).
2. Redirect URL must be exactly
   `https://<host>/api/integrations/anilist/callback` (set `ANILIST_REDIRECT_URI`).
3. Set `ANILIST_CLIENT_ID`, `ANILIST_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`.

## Sync queue

`backend/jobs/`. A durable `SyncJob` row is enqueued on a completion (and on
manual sync), then drained.

- **Atomic claim with correct NULL-lease semantics.** A fresh job has
  `leaseExpiresAt = NULL`, and `NULL < now` is falsy, so the predicate is written
  to make a NULL lease explicitly claimable. Claiming is one atomic `updateMany`
  that sets `status/leaseOwner/leaseExpiresAt` **and** increments `attempts`;
  the affected-row count (0 or 1) is the arbiter between concurrent workers.
- **Abandoned-lease recovery**: a periodic sweep resets expired `processing`
  leases to `pending` (or `permanently_failed` past `MAX_ATTEMPTS`).
- **Idempotent** by the unique `idempotencyKey` — re-enqueueing a completed
  operation is a no-op, so a duplicate AniList update cannot occur.
- Exponential backoff with jitter; bounded concurrency per drain.

### Draining

1. **In-request drain** — after a completion, `void drainSyncJobsInBackground()`
   (never awaited by playback; no-ops when AniList/DB is unconfigured or a drain is
   already running on the instance).
2. **Cron** — `GET/POST /api/cron/sync-jobs`, guarded by `CRON_SECRET` (Vercel
   sends `Authorization: Bearer <CRON_SECRET>`; `?secret=` is accepted for
   manual/self-hosted pokes). `vercel.json` schedules `*/15 * * * *`.
   **Vercel Hobby cannot use sub-daily cron** — on Hobby, the in-request drain
   and manual "Sync now" remain functional; the schedule needs Pro.
3. **Standalone worker** — `backend/jobs/worker.mjs` runs the same claim logic in
   a loop for self-hosting:
   `node --experimental-strip-types backend/jobs/worker.mjs`. Note: the worker
   imports TypeScript sources; because those modules use the `@/*` alias in a few
   places, run it from the compiled output (or with a resolver that understands
   the alias) in a real self-hosted setup.

## Import / Export

- `GET /api/settings/export` → JSON bundle of settings, watchlist and history.
- Import is **two separate requests bound by a server-issued preview token**:
  - `POST /api/import/preview` — validates shape, rejects prototype-polluting
    keys and oversized payloads, computes a **dry-run change set**
    (add/update/skip/conflict), and returns a **single-use, expiring** token
    (only its hash + a payload hash are stored). **Writes nothing.**
  - `POST /api/import/apply` — re-authenticates from the session, re-validates
    the payload hash matches the previewed one (rejects client changes), checks
    the token is unused + unexpired + owned by the caller, then applies in a
    **single transaction**. Expired/unknown token → 409 (re-preview).

## Graceful degradation

| Missing env | Effect |
|---|---|
| `DATABASE_URL` | Settings/auth/tracking/watchlist routes return 503 `DB_NOT_CONFIGURED`; **browsing + playback unaffected** |
| `AUTH_SECRET` | Auth disabled (`auth: false` in `/api/capabilities`) |
| `ANILIST_CLIENT_ID`/`SECRET` | AniList panel shows "not configured"; sync disabled |
| `TOKEN_ENCRYPTION_KEY` | AniList tokens cannot be stored → AniList reported as not ready |
| `CRON_SECRET` | Cron route returns 503; in-request drain still works |
| `RESEND_API_KEY`/`SMTP_URL` | Reset/verify show "email delivery not configured" |
| `UPSTASH_*` | Rate limiter falls back to per-instance memory (fail-open) |

## Deployment (Vercel)

1. Set all env vars from `.env.example` (only `API_BASE_URL` is required for the
   app to function at all; the rest are optional-at-runtime).
2. `npm run build` runs `prisma generate && next build`. `prisma generate` does
   **not** connect to the DB, so the build succeeds without one.
3. Run `npx prisma migrate deploy` as a release step (uses `DIRECT_URL`) — the
   first migration is non-destructive (empty DB).
4. Use the **pooled** `DATABASE_URL` at runtime and the **direct** `DIRECT_URL`
   for migrations. `lib/db.ts` caches the client in a global in dev to avoid
   connection exhaustion.
5. Prisma/Argon2 route handlers are `runtime = "nodejs"` (asserted by a test),
   never edge.

## Known limitations

- No real-time two-way AniList sync (one-way push + manual sync).
- No background browser notifications (no push provider is configured).
- Avatar uploads unsupported (URL field only).
- On Vercel Hobby, scheduled sync needs the in-request drain or manual sync.
- An "adult content" preference is intentionally out of scope.
