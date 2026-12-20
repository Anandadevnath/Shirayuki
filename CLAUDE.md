# Shirayuki

Anime streaming site. Next.js 15 (App Router), React 19, TypeScript, Tailwind 4, Prisma 7 + Neon Postgres, next-auth v5 (credentials, JWT), zustand. Scraper API lives in the sibling `../Shirayuki-Anime-API`.

## Commands

- `npm run dev` — dev server on :3000
- `npm run typecheck` — `tsc --noEmit`
- `npm run lint` — eslint
- `npm test` — `node --test` over `lib/**`, `app/**`, `backend/**`. Test files import siblings with a `.ts` extension.
- `npm run prerender:check`, `bundle:check`, `verify:cache` — run before a deploy
- Deploy: Vercel project `devnath1/shirayuki`

## Conventions

- No code comments. Keep only lint and TypeScript directives.
- `key="sidebar"` on `EpisodeSidebar` stops a false React key warning. Keep it.
- Keep fixed floors in `.browserslistrc`; "last N versions" ships ES5.
- Toasts: use `toast` / `useToastOn` from `lib/stores/toast`. The viewport is mounted once in `app/layout.tsx`.
- Auth UI lives at `/login` (`components/auth/AuthForm.tsx`). Redirect targets must go through `safeNext`.

## Security-sensitive code

Review carefully, add tests, never loosen without a reason:

- `lib/auth.ts`, `app/api/auth/**` — sign-in is rate limited in `app/api/auth/[...nextauth]/route.ts`
- `lib/api/proxy-guard.ts` — SSRF guard with DNS pinning
- `lib/api/cron-auth.ts` — cron endpoints accept only `Authorization: Bearer`
- `app/api/stream/route.ts` — non-media upstream types are forced to `video/mp2t`

`.env` and `.env.local` hold real secrets. Never read, print or edit them. Hooks in `.claude/hooks` block this and run eslint and tsc after each TS edit.
