#!/usr/bin/env node

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const NEXT_DIR = ".next";
const CANDIDATES = [
  join(NEXT_DIR, "server", "app", "index.html"),
  join(NEXT_DIR, "server", "app", "index.rsc"),
];

const allowUnreachable = process.argv.includes("--allow-unreachable");

function findHomeHtml() {
  for (const p of CANDIDATES) {
    if (existsSync(p)) return p;
  }
  return null;
}

const SUCCESS_MARKERS = [
  "Browse, discover and watch anime",
  "section-stack",
];
const ERROR_MARKERS = ["Something melted", "We couldn", "t reach the provider"];

function main() {
  const file = findHomeHtml();
  if (!file) {
    console.log("Prerender check skipped: no prerendered home HTML found.");
    process.exit(0);
  }

  const html = readFileSync(file, "utf8");

  const hasSuccess = SUCCESS_MARKERS.some((m) => html.includes(m));
  const hasError = ERROR_MARKERS.some((m) => html.includes(m));

  if (hasSuccess && !hasError) {
    console.log(`Prerender check OK: ${file} contains real home content.`);
    process.exit(0);
  }

  if (hasError) {
    const msg = `Prerendered home looks like the ErrorState (upstream unreachable at build): ${file}`;
    if (allowUnreachable) {
      console.warn(`WARN: ${msg}`);
      process.exit(0);
    }
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }

  console.error(`FAIL: prerendered home HTML (${file}) has no recognisable board content.`);
  process.exit(1);
}

main();
