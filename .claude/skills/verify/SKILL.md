---
name: verify
description: Run Shirayuki's done-gate (lint, typecheck, test, build, bundle and prerender checks) and report pass/fail per step. Use before claiming work is done, before committing, or when asked to "verify", "check everything" or "is it green".
---

Run from the Shirayuki repo root, in this order. Stop at the first failure, show its shortest decisive error line, fix it, and rerun from that step.

1. `npm run lint`
2. `npm run typecheck` — TS6053 errors about missing `.next/types` are a timing artifact; rerun after `next build` before treating them as real.
3. `npm test` — node:test, not jest/vitest. Single file: `node --test path/to/file.test.ts`.
4. `npm run build` — `prisma generate && next build`. Needs `DATABASE_URL` in `.env`.
5. `npm run bundle:check` — needs step 4's output.
6. `npm run prerender:check`

Never run `npm run verify:cache` here: it needs a live deploy.

Report one line per step: pass, or fail with the error. Do not claim done unless all six pass.
