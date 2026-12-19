#!/usr/bin/env node

const base = (process.argv[2] || process.env.BASE_URL || "https://shirayuki-livid.vercel.app").replace(/\/$/, "");

const htmlHeaders = { Accept: "text/html,application/xhtml+xml" };

async function head(path, extraHeaders = {}) {
  const res = await fetch(`${base}${path}`, {
    method: "GET",
    headers: { ...htmlHeaders, ...extraHeaders },
    redirect: "manual",
  });
  return {
    status: res.status,
    cacheControl: res.headers.get("cache-control") ?? "",
    vercelCache: res.headers.get("x-vercel-cache") ?? "",
    age: res.headers.get("age") ?? "",
    vary: res.headers.get("vary") ?? "",
  };
}

const failures = [];
function check(name, cond, detail) {
  if (cond) {
    console.log(`  ✔ ${name}`);
  } else {
    console.log(`  \u2717 ${name} — ${detail}`);
    failures.push(`${name}: ${detail}`);
  }
}

async function main() {
  console.log(`Verifying cache headers against ${base}\n`);

  console.log("GET /");
  const home = await head("/");
  check("home is not no-store", !/no-store/i.test(home.cacheControl), `got "${home.cacheControl}"`);
  check("home has s-maxage", /s-maxage=\d+/.test(home.cacheControl), `got "${home.cacheControl}"`);

  const home2 = await head("/");
  console.log("GET / (repeat)");
  check(
    "home second request is a cache HIT or has age>0",
    home2.vercelCache.toUpperCase() === "HIT" || Number(home2.age) > 0,
    `x-vercel-cache="${home2.vercelCache}" age="${home2.age}"`,
  );

  console.log("GET /watch/<sample>");
  const watch = await head("/watch/one-piece-1/ep-1");
  const watchShared = /s-maxage=\d+/.test(watch.cacheControl) && !/private|no-store/i.test(watch.cacheControl);
  check(
    "watch HTML does not wrongly advertise a shared cache",
    !watchShared,
    `got "${watch.cacheControl}" — a per-request token route must not be publicly cached`,
  );

  console.log("GET /api/sources (missing params)");
  const sources = await head("/api/sources");
  check(
    "api/sources is no-store",
    /no-store/i.test(sources.cacheControl),
    `got "${sources.cacheControl}"`,
  );

  console.log("");
  if (failures.length) {
    console.error(`FAILED (${failures.length}):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log("All cache-header assertions passed.");
}

main().catch((e) => {
  console.error("verification error:", e.message);
  process.exit(2);
});
