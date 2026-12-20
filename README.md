<div align="center">

<img src="public/logos/readme-mark.png" alt="Shirayuki" width="120" /><br/>
<img src="public/logos/readme-wordmark.png" alt="Shirayuki" width="280" />

**A fast, dark-first anime streaming client built with Next.js.**

<p>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca?logo=react" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss" />
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-22d3ee" />
</p>

[Features](#features) · [Getting started](#getting-started) · [Configuration](#configuration) · [Deployment](#deployment) · [Architecture](#architecture) · [Contributing](#contributing)

</div>

---

## Overview

Shirayuki is an anime streaming front end. It pulls catalogue and stream data from a
separate scraper API, validates every response, and plays HLS through a first-party
proxy. A failing upstream renders an empty state instead of crashing the page.

Accounts, cloud sync and AniList / MyAnimeList tracking are optional. Browsing and
playback work with only `API_BASE_URL` configured.

## Features

**Watching**
- HLS player with quality switching, subtitles, playback speed, picture-in-picture and keyboard shortcuts
- Skip intro and outro, with optional auto-skip
- Automatic recovery from fatal errors and mid-playback server failover
- Sub and dub selection, remembered per user
- Continue Watching, stored locally and synced when signed in

**Discovery**
- Spotlight and rails on the home page, release schedule, A–Z, genre and category browsing
- Search with a command palette (<kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>K</kbd>)

**Accounts and tracking** *(optional)*
- Email and password accounts, profile, password reset, account deletion
- Cloud watch history, watchlist and settings, with data export and import
- AniList and MyAnimeList OAuth with automatic status updates (Watching, Completed, and so on) and a retryable sync queue

## Tech stack

| Layer      | Technology                                  |
| ---------- | ------------------------------------------- |
| Framework  | Next.js 15 (App Router, React Server Components) |
| Language   | TypeScript (strict)                         |
| UI         | React 19, Tailwind CSS 4, Motion            |
| Playback   | hls.js with native HLS fallback             |
| State      | Zustand                                     |
| Validation | Zod                                         |
| Data       | PostgreSQL via Prisma 7                     |
| Auth       | Auth.js (next-auth v5)                      |

## Getting started

**Requirements:** Node.js 24.x and npm.

```bash
git clone <repo-url>
cd shirayuki
npm install
echo "API_BASE_URL=https://your-scraper-api.example.com" > .env
npm run dev
```

Open <http://localhost:3000>.

`API_BASE_URL` must not end with a slash. It is read on the server only, so do not
prefix it with `NEXT_PUBLIC_`.

### Scripts

| Command                   | Description                                           |
| ------------------------- | ----------------------------------------------------- |
| `npm run dev`             | Start the dev server                                  |
| `npm run build`           | Generate the Prisma client and build for production   |
| `npm start`               | Serve the production build                            |
| `npm run lint`            | ESLint                                                |
| `npm run typecheck`       | `tsc --noEmit`                                        |
| `npm test`                | Run tests with the Node test runner                   |
| `npm run db:deploy`       | Apply Prisma migrations                               |
| `npm run bundle:check`    | Enforce the bundle-size budget (run after a build)    |
| `npm run prerender:check` | Check that the prerendered home page is not an error page |
| `npm run verify:cache`    | Check cache headers against a live deployment         |

Before opening a PR, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`.

## Configuration

Only `API_BASE_URL` is required. Each optional feature turns on when its variables
are set and otherwise shows a "not configured" state.

| Variable | Feature | Description |
| -------- | ------- | ----------- |
| `API_BASE_URL` | Core (required) | Base URL of the scraper API, without a trailing slash |
| `DATABASE_URL`, `DIRECT_URL` | Accounts | PostgreSQL connection string; `DIRECT_URL` is the direct connection used for migrations |
| `AUTH_SECRET` | Accounts | Secret used to sign sessions |
| `APP_URL` | Accounts, OAuth | Public origin of the site, used in emails and OAuth redirects |
| `TOKEN_ENCRYPTION_KEY` | Tracking | Key used to encrypt stored AniList and MyAnimeList tokens |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email | Sends verification and password-reset emails |
| `CRON_SECRET` | Sync | Bearer token required by `/api/cron/*` |
| `ANILIST_CLIENT_ID`, `ANILIST_CLIENT_SECRET`, `ANILIST_REDIRECT_URI` | AniList | OAuth app from <https://anilist.co/settings/developer> |
| `MAL_CLIENT_ID`, `MAL_CLIENT_SECRET`, `MAL_REDIRECT_URI` | MyAnimeList | OAuth app from <https://myanimelist.net/apiconfig> |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Rate limiting | Shared rate limiter; falls back to in-memory when unset |

Redirect URIs must match the URL registered with each provider exactly:

```
<APP_URL>/api/integrations/anilist/callback
<APP_URL>/api/integrations/myanimelist/callback
```

See [`backend/README.md`](./backend/README.md) for the account, sync and cron design.

## Deployment

The app deploys to [Vercel](https://vercel.com) with no extra configuration.

1. Import the repository into Vercel.
2. Add the environment variables above for the Production environment.
3. Deploy. The build runs `prisma generate` and `next build`.
4. If you use accounts, run `npm run db:deploy` against your database.
5. Register the production callback URLs with AniList and MyAnimeList.

Env changes take effect on the next deployment.

Image hosts are allow-listed in `next.config.ts` (`POSTER_HOSTS`). Add a hostname there
to load posters from a new CDN.

### API routes

| Route               | Purpose |
| ------------------- | ------- |
| `/api/stream`       | HLS proxy: adds the upstream `Referer` and rewrites playlist URIs |
| `/api/subtitle`     | WebVTT proxy |
| `/api/sources`      | Source resolver for mid-playback failover (`no-store`) |
| `/api/suggest`      | Search suggestions |
| `/api/search-index` | Catalogue slice for the command palette |

## Architecture

```
Scraper API ──▶ lib/providers ──▶ lib/api ──▶ Server Components ──▶ UI
                (Zod-validated)   (Result<T,E>, retry, dedupe)

Browser player (hls.js) ──▶ /api/stream ──▶ upstream CDN
```

- **Provider layer** (`lib/providers`): validates raw upstream data with Zod and normalizes it to app models. Components never call a provider directly; they go through the `lib/api` facade.
- **Request layer** (`lib/api`): typed `Result<T, E>`, request deduplication, timeouts, bounded retries with backoff, and fallbacks for malformed data.
- **Proxy security**: `/api/stream` and `/api/subtitle` only fetch public hosts. Each request checks scheme, host and resolved IP, pins the connection to the validated IP, and re-checks every redirect.
- **Local first**: Continue Watching works from `localStorage` with no account.

```
app/          routes and API handlers
backend/      accounts, settings, sync jobs, integrations
components/   UI, grouped by area
lib/          providers, request layer, player logic, stores, utilities
prisma/       schema and migrations
docs/         design and planning notes
```

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch: `git checkout -b feat/your-change`.
2. Make your change and add tests where it makes sense.
3. Run `npm run lint && npm run typecheck && npm test && npm run build`.
4. Open a pull request describing what changed and why.

To report a security issue, contact the maintainers privately instead of opening a public issue.

## Disclaimer

Shirayuki does not host any media. Content is served by third-party providers, and the
project is intended for educational and personal use. Respect the providers' terms and
applicable copyright law.

## License

Released under the [MIT License](./LICENSE.md).
