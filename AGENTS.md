# AGENTS.md — Shirayuki

Anime streaming client: Next.js 15 (App Router, RSC), React 19, TypeScript 5.7 strict, Tailwind v4, zod, zustand, hls.js. Deployed to Vercel (Singapore region). npm only — the repo ships `package-lock.json`, no pnpm/yarn lockfile. Node is pinned `24.x` in `package.json` engines.

## Commands

```bash
npm run dev          # http://localhost:3000
npm run build        # prisma generate && next build — run before claiming a routing/config change is safe
npm run typecheck    # tsc --noEmit
npm test             # node --test "lib/**/*.test.ts" "app/**/*.test.ts" "backend/**/*.test.ts" (~260 tests)
npm run lint         # eslint . (ESLint 9 flat config in eslint.config.mjs)
node --test lib/api/proxy-guard.test.ts   # single file — node:test, NOT jest/vitest
npm run bundle:check   # scripts/check-bundle-size.mjs — needs a prior `next build`
npm run prerender:check  # scripts/check-prerender.mjs — asserts home HTML isn't ErrorState/blank
npm run verify:cache     # scripts/verify-cache-headers.mjs — needs a LIVE deploy, not CI
```

- **Run `lint` -> `typecheck` -> `test` -> `build` before claiming work is done.** A CI workflow (`.github/workflows/ci.yml`, running those four plus `bundle:check` and `prerender:check`) was committed once but is **not on HEAD** — `.github/` does not exist in the tree, so nothing currently runs on push. The README still claims it does; that's stale. `bundle:check` needs a prior `next build`; `verify:cache` needs a LIVE deploy (never CI). `npm run lint` works — a flat-config `eslint.config.mjs` replaced the old broken `next lint` invocation; do not switch it back to `next lint`. There is still no Prettier and no pre-commit hook.
- Tests execute `.ts` directly (Node 24 native type stripping — no build step or loader), so **test files import relatively with an explicit extension** (`./concurrency.ts`, `./sanitize.ts`). The `@/*` alias and extensionless imports do not resolve under `node --test`. For the same reason, import leaf modules only: `lib/api/index.ts` pulls the provider graph, whose extensionless imports Node cannot resolve — that's why `safe`/`withTimeout` live in `lib/api/concurrency.ts` and are re-exported from the facade.

## Environment

- `API_BASE_URL` (required, server-side only — never `NEXT_PUBLIC_`) points at the upstream scraper. It lives in the gitignored `.env` (`.gitignore` ignores `.env*` except `.env.example`, which now exists and documents every backend var — see the Backend section).
- Must be strict `KEY=VALUE` form and **no trailing slash**: the client prepends `/api/v2/...`, so a trailing slash double-slashes and 308-redirects. A bare-URL line is silently ignored by Next's dotenv loader, and the client falls back to a disabled legacy domain.

## Data layer (read before touching fetches)

- Components only ever see the normalized models in `lib/providers/types.ts`. Raw upstream shapes are handled exclusively in `lib/providers/hianime/` (`schemas.ts` zod validation → `mappers.ts` field-drift normalization).
- `lib/api/index.ts` is the single facade for data access. Its exports are wrapped in React `cache()` — use them in both `generateMetadata` and page renders so a visit fetches once. Don't call `lib/providers/hianime` directly from components.
- Data calls go through `safe()` → `Result<T, E>`; render empty states, never let a provider error crash a page. Upstream is a fragile scraper with ephemeral stream tokens (fetched `no-store`).
- To swap providers, replace `lib/providers/hianime` and keep the types/mappers shape — nothing app-side should change.
- **Hybrid streams** (`lib/providers/hybrid/`): hianime stays the catalog (ids, detail, episodes). The watch page matches the title on animex / reanime / anikoto / anv (`findAlternates`, pure matcher in `match.ts`) and appends one backup server per provider with nameId `alt:<provider>:<altId>`; the facade `getSources` routes those to the provider. `alt:` servers need the real episode number as `ep`, not the regex guess on the opaque hash. reanime/anv play through the API's own proxy, so they are skipped when `API_BASE_URL` is loopback (dev).
- Client persistence is local-first, and `localStorage` is treated as untrusted input: `lib/progress/local.ts` (continue-watching), `lib/watchlist/local.ts` (My List), and `lib/completed/local.ts` (completed marker) each read a JSON map through `lib/storage/sanitize.ts` (prototype-pollution + shape guards) and dispatch a `window` event so mounted buttons re-read without prop drilling. Add a new local map by copying one of these three, not by touching `localStorage` directly.

## Config gotchas (`next.config.ts`)

- New poster image host → append to `POSTER_HOSTS` (exact + `**.` wildcard patterns are generated for each entry). Un-allowlisted hosts throw `next-image-unconfigured-host` at runtime; fall back to a plain `<img>` for one-off images (the Player poster does this).
- `<Image>` `quality` values must be in the `qualities` allowlist `[50, 70, 75, 80, 85, 90]`; other values get a 400 from the optimizer and silently break posters. Don't remove 75 (Next's default-quality value, requested by every `<Image>` that omits `quality`).
- `/api/stream` and `/api/subtitle` are SSRF-guarded by `lib/api/proxy-guard.ts` (scheme, public host/IP, DNS re-resolution on every redirect hop, bounded timeout). Don't relax it; behavior is covered by `lib/api/proxy-guard.test.ts`. Both proxy routes deliberately send no permissive CORS headers.
- Security headers and the CSP baseline live in `headers()` — don't strip them when editing config.

## Motion (two systems — pick the right one)

Two animation systems coexist on purpose; adding to the wrong one is the easiest mistake here.

- **CSS (default).** Keyframes + the `html[data-anim="1"] [data-reveal]` viewer-observer system in `app/globals.css` and `lib/utils/reveal-observer.ts` handle entrance choreography, shimmer/skeletons, marquees and ambient drift. It is declarative, costs no JS per frame, and is the right choice for almost everything. `Reveal`/`data-reveal` elements are opacity-0 until the observer arms them — so **never wrap grid/rail cards (`components/anime/Grid.tsx`, `Rail.tsx`) in `Reveal`** or they render blank until hydration.
- **Motion for React** (`motion` v14, imported as `motion/react`) is used **only where CSS is awkward or impossible**: pointer-driven motion (tilt/parallax/sheen), spring physics, `AnimatePresence` exits, and scroll-linked transforms read back per frame. It lives in `lib/motion/tokens.ts` (single source for durations/curves/springs/stagger — import from here, don't hand-pick numbers) and `components/motion/` (`MotionProvider`, `TiltCard`). Wrapped around the app in `app/layout.tsx`; `MotionProvider` sets `reducedMotion="user"`, the JS-side counterpart the CSS `@media (prefers-reduced-motion)` catch-all cannot reach. Keep Motion off touch/reduced-motion surfaces (gate with `lib/utils/useMediaQuery.ts` / `lib/utils/useReducedMotion.ts`); for primary CTAs use `TapLink`/`TapButton` from `components/motion/tappable.tsx`, secondary controls keep the cheaper CSS `.press`.

## Routes & conventions

- Browse pages live in `app/(browse)/` (az, category, genre, schedule, search); detail is `app/anime/[id]/` (JSON-LD); player is `app/watch/[id]/[ep]/`; `app/watch/[id]/page.tsx` resolves the resume episode server-side then client-redirects; `app/watchlist/` is local-only.
- Browse filtering is client-side over server-fetched data: `components/discovery/DiscoveryToolbar.tsx` (title search, type filter, sort, view toggle, count, clear) + `DiscoveryBoard.tsx` (client) are wired into az/category/genre and the home board; `ToolbarSelect.tsx`/`ViewToggle.tsx` are its primitives. `/schedule` uses `ScheduleBoard.tsx` instead (server surfaces rendered directly). This is filtering, not a new fetch layer — data still comes from `lib/api/index.ts`.
- API routes: `/api/stream`, `/api/subtitle`, `/api/suggest`, `/api/search-index`, and `/api/sources` (client-side source resolver for the player's mid-playback failover). There is **no `/api/schedule`** — the README mentions one, but the schedule is fetched server-side in `app/(browse)/schedule/page.tsx`.
- Design tenet: one AnimeCard, one Nav, one Player — add variants, not duplicate components. Ranked listings (Top Upcoming/Trending) reuse one client `components/anime/RankedGrid.tsx` that measures its live column count via `lib/utils/useGridColumns.ts` (default 6) instead of a per-breakpoint CSS guess, so "Top N + View more" collapses to whole rows with no partial row; render grid/rail cards through `components/anime/Grid.tsx`/`Rail.tsx` (both feed `components/ui/SmartImage.tsx` for posters) rather than new grids.
- **Navigation is one typed config**: `lib/nav/config.ts` is the single source for both the desktop rail and the drawer. `NAVBAR_ITEMS` render in the rail (`hidden md:flex`); `DRAWER_GROUPS` + `visibleDrawerGroups(railVisible)` resolve what the drawer shows. The **hamburger is intentionally visible at EVERY breakpoint** (`components/layout/Nav.tsx` has no `md:hidden` on it) and the drawer (`components/layout/NavDrawer.tsx`) is a modal at all widths — do not re-hide either behind a breakpoint. The invariant is *no simultaneously-visible duplicate*: when the rail is on screen (`railVisible`, a `(min-width:768px)` matchMedia in Nav.tsx) the drawer drops its "Navigate" group; when the rail is hidden the drawer supplies those links. `assertNavUniqueness()` throws at module load if a path duplicates across either presentation — don't bypass it, and add destinations by editing the config, never by adding `<Link>`s to Nav/NavDrawer directly.
- The legal pages `app/terms`, `app/privacy`, `app/dmca` (via `components/common/LegalPage.tsx`) exist because the footer + drawer link to them; the categories used in the config (`/category/{slug}`) are all live upstream ids.
- The Player is loaded `ssr: false` via `components/player/PlayerLoader.tsx`; keep `hls.js` out of the initial page bundle.
- `/watch/*` is `noindex` by design: `app/robots.ts` disallows `/watch/` and `/api/`, and the page metadata reinforces it.
- Dark-first OKLCH frost tokens and motion rules live in `app/globals.css`; design tokens and specs: `DESIGN.md`; the full plan is in `docs/`. Two motion systems coexist — see the "Motion" section above before adding animation.
- Path alias: `@/*` maps to the repo root (no `src/` dir).
- **Home board reveals as ONE unit** (`app/page.tsx`): `HomePage` starts `getHome()` + `getSchedule()` concurrently, then `HomeBoard` awaits **both** (`Promise.all`) before rendering any section, and the schedule renders inline (no `<Suspense>` island). Sections must NOT be wrapped in the viewport-`Reveal` wrapper — that made them fade in one-by-one on scroll ("sections loading late"). The route skeleton (`app/loading.tsx`) → board swap is one crossfade; inner card/rail cascades still stagger. Keep the two `withTimeout` deadlines (home 20s, schedule 12s) so a slow upstream can't hang the board forever.
- **The home page is edge-cached via route-level ISR**, not a `headers()` rule: `app/page.tsx` sets `export const revalidate = 60`, so Next emits the shared `s-maxage=60, stale-while-revalidate=…` directive itself. A `next.config.ts` `headers()` rule cannot achieve this — the framework's own `Cache-Control` wins for a dynamically-rendered route (a former `headers()` rule for `/` was silently ineffective and has been removed). `/watch/*` is NOT cached: it sits under an unbounded dynamic segment and resolves ephemeral stream tokens, so it stays dynamic by necessity. Don't "restore" a `headers()` cache rule for `/` or `/watch/*` — re-read the comments in `next.config.ts` and `app/page.tsx` first.
- Most tracked files are not app code: `.agents/`, `.claude/`, `.kilo/` and `skills-lock.json` hold vendored agent skills, and `graphify-out/` is a generated knowledge graph. Don't edit these during feature work.

## Backend (accounts, tracking, AniList sync)

All backend business logic lives in a root-level `backend/` directory; route handlers in `app/api/*` are thin (validate → `requireUser()` → call a service). The full reference is `backend/README.md` — read it before touching anything here.

- **Everything is optional and must degrade.** Browsing/playback work with no backend env. Missing `DATABASE_URL` → routes return 503 `DB_NOT_CONFIGURED`; missing AniList/email vars → the relevant panel shows an explicit disabled state. Never present a form that silently does nothing. `backend/config/capabilities.ts` is the single source for what's enabled; `/api/capabilities` exposes booleans (never secrets).
- **Prisma 7 specifics.** Connection URLs are NOT in `prisma/schema.prisma` — they live in `prisma.config.ts` (CLI uses `DIRECT_URL`) and the runtime client uses the **driver adapter** (`@prisma/adapter-pg`) with the pooled `DATABASE_URL`. `lib/db.ts` is the app layer's ONLY Prisma import site (global-cached in dev). The generated client goes to `lib/generated/prisma` (git-ignored; `npm run build` runs `prisma generate`).
- **Two hand-written partial unique indexes** in the migrations enforce the AniList mapping model (one verified mapping per provider; one verified provider per `anilistId`, both `WHERE status='VERIFIED'`) — Prisma's DSL can't express them; don't remove them.
- **Identity comes only from `requireUser()`** (`backend/services/session.ts`). No route accepts a user id from the request body. `sessionEpoch` invalidates older JWTs on password change.
- **Argon2id is `@node-rs/argon2`** (prebuilt, no node-gyp). Every route touching Prisma/Argon2/Auth is `export const runtime = "nodejs"` — **never edge**; `backend/services/deployment.test.ts` asserts this.
- **Pure logic is separated for `node --test`.** `*.rules.ts` / `*.match.ts` / `*.policy.ts` / `backend/jobs/sync-queue.ts` have no DB or framework imports; services are thin shells over a repository interface. Backend leaf tests must follow the same relative-`.ts` import rule as the rest of the repo, and must NOT transitively import `next/headers`, `next-auth`, or the Prisma client (Node can't resolve them) — keep capability/config logic pure instead. Node's strip-only mode also rejects TS **parameter properties** (`constructor(public x: T)`) — assign fields explicitly.
- **Sync queue claiming is subtle**: a fresh job's `leaseExpiresAt` is NULL and `NULL < now` is falsy, so the claim predicate must explicitly allow NULL. `backend/jobs/sync-queue.ts` holds the tested logic; `sync-queue.prisma.ts` is the atomic `updateMany` implementation.
- **Client tracking is local-first**: `lib/tracking/client.ts` always writes localStorage + dispatches the existing `shirayuki:*` events, then mirrors to the server only when signed in. `TrackingProvider` (in the root layout) seeds it via same-origin probes; the root layout stays a SYNC component so the home page keeps its ISR.
- **AniList is a linked OAuth connection, never a login identity.** OAuth is server-side redirect + server-side code exchange (authorization-code, **no PKCE**; the CSP forbids browser calls to `anilist.co`, so all AniList traffic goes through `/api/integrations/anilist/*`). Tokens are AES-256-GCM encrypted with `TOKEN_ENCRYPTION_KEY`. No scraping, no browser automation, no passwords.
- **Env**: `.env.example` documents every var and marks which are required-to-build vs optional-at-runtime. `API_BASE_URL` is the only var the app needs to function at all.

