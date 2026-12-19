import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const API_DIR = fileURLToPath(new URL("../../app/api/", import.meta.url));

const NODE_ONLY_MARKERS = [
  "@/lib/db",
  "@/lib/auth",
  "@/backend/",
  "@node-rs/argon2",
  "prisma",
];

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (entry === "route.ts") out.push(p);
  }
  return out;
}

test("no route touching Prisma/Argon2/Auth is declared on the edge runtime", () => {
  const routes = walk(API_DIR);
  assert.ok(routes.length > 10, "expected many API routes to scan");
  const edge: string[] = [];
  for (const file of routes) {
    const src = readFileSync(file, "utf8");
    if (!/runtime = "edge"/.test(src)) continue;
    if (NODE_ONLY_MARKERS.some((m) => src.includes(m))) {
      edge.push(file.replace(API_DIR, ""));
    }
  }
  assert.deepEqual(edge, [], `Node-only routes must not declare edge: ${edge.join(", ")}`);
});

test("every route that touches the backend declares runtime = \"nodejs\"", () => {
  const routes = walk(API_DIR);
  const offenders: string[] = [];
  for (const file of routes) {
    const src = readFileSync(file, "utf8");
    const touchesBackend = NODE_ONLY_MARKERS.some((m) => src.includes(m));
    if (touchesBackend && !/export const runtime = "nodejs"/.test(src)) {
      offenders.push(file.replace(API_DIR, ""));
    }
  }
  assert.deepEqual(offenders, [], `backend routes missing runtime="nodejs": ${offenders.join(", ")}`);
});
