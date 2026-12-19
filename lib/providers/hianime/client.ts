import { z } from "zod";

const API_BASE_URL =
  process.env.API_BASE_URL ?? "https://shirayuki-anime-api-ruby.vercel.app";

export const V2 = "/api/v2/hianime";

interface FetchOpts {
  revalidate?: number | false;
  tags?: string[];
  noStore?: boolean;
  timeoutMs?: number;
}

const inflight = new Map<string, Promise<unknown>>();

function dedupeKey(url: string, opts: FetchOpts): string {
  const mode = opts.noStore ? "no-store" : `revalidate:${opts.revalidate ?? "-"}`;
  return `${mode} ${url}`;
}

export async function apiFetch<T extends z.ZodTypeAny>(
  path: string,
  schema: T,
  opts: FetchOpts = {},
): Promise<z.infer<T>> {
  const key = dedupeKey(`${API_BASE_URL}${path}`, opts);
  const existing = inflight.get(key);
  if (existing) return existing as Promise<z.infer<T>>;

  const run = doFetch(path, schema, opts).finally(() => inflight.delete(key));
  inflight.set(key, run);
  return run;
}

async function doFetch<T extends z.ZodTypeAny>(
  path: string,
  schema: T,
  opts: FetchOpts,
): Promise<z.infer<T>> {
  const url = `${API_BASE_URL}${path}`;
  if (process.env.NODE_ENV !== "production" && process.env.DEBUG_API)
    console.warn(`[api] ${opts.noStore ? "no-store" : "cached"} ${url}`);
  const next: { revalidate?: number | false; tags?: string[] } = {};
  if (opts.revalidate !== undefined) next.revalidate = opts.revalidate;
  if (opts.tags) next.tags = opts.tags;

  const init: RequestInit & { next?: typeof next } = {
    headers: { Accept: "application/json" },
    ...(opts.noStore ? { cache: "no-store" } : { next }),
  };

  let lastErr: unknown;
  const attempts = 3;
  const timeouts = [15_000, 15_000, 12_000];
  const backoffs = [400, 900];
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const controller = new AbortController();
      const budget = opts.timeoutMs ?? timeouts[attempt] ?? 12_000;
      const timeout = setTimeout(() => controller.abort(), budget);
      let res: Response;
      try {
        res = await fetch(url, { ...init, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
      if (!res.ok) {
        let detail = "";
        try {
          detail = (await res.text()).slice(0, 140).replace(/\s+/g, " ").trim();
        } catch {}
        if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
          throw new NonRetryError(`HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
        }
        const retryAfter = parseRetryAfter(res.headers.get("retry-after"));
        const gate = new Error(`HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
        if (retryAfter != null) (gate as Error & { retryAfterMs?: number }).retryAfterMs = retryAfter;
        throw gate;
      }
      const json = await res.json();
      try {
        return schema.parse(json);
      } catch (parseErr) {
        if (parseErr instanceof z.ZodError) {
          throw new NonRetryError(
            `schema mismatch: ${parseErr.issues[0]?.message ?? "invalid payload"}`,
          );
        }
        throw parseErr;
      }
    } catch (err) {
      lastErr = err;
      if (err instanceof NonRetryError) throw err.cause ?? err;
      const backoff = backoffs[attempt];
      if (backoff !== undefined) await sleep(backoffDelay(err, backoff));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Provider fetch failed");
}

function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;
  const secs = Number(header);
  if (Number.isFinite(secs) && secs >= 0) return Math.min(secs * 1000, 5000);
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.min(Math.max(date - Date.now(), 0), 5000);
  return null;
}

function backoffDelay(err: unknown, baseMs: number): number {
  const hinted = (err as { retryAfterMs?: number } | null)?.retryAfterMs;
  if (typeof hinted === "number") return hinted;
  const jitter = Math.random() * baseMs * 0.5;
  return baseMs + jitter;
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

class NonRetryError extends Error {
  cause: Error;
  constructor(message: string) {
    super(message);
    this.cause = new Error(message);
  }
}
