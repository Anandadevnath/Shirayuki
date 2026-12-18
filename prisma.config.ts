import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Prisma 7 config. The CLI (migrate / studio / introspection) uses the DIRECT,
 * non-pooled connection — pooled connection strings (Neon `-pooler`, PgBouncer)
 * break migrations. The runtime client (lib/db.ts) uses the POOLED
 * `DATABASE_URL` through the pg driver adapter.
 *
 * Env vars are optional at config-load time so `prisma generate` and the app
 * build succeed without a database (graceful degradation): a missing URL only
 * fails an actual migrate/query, never `next build`.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
