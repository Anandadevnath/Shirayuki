interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface RateLimitConfig {
  limit: number;
  windowSeconds: number;
}

export const DEFAULT_MANIFEST_LIMIT: RateLimitConfig = {
  limit: Number(process.env.PROXY_MANIFEST_RATE_LIMIT) > 0
    ? Number(process.env.PROXY_MANIFEST_RATE_LIMIT)
    : 120,
  windowSeconds: Number(process.env.PROXY_RATE_WINDOW_SECONDS) > 0
    ? Number(process.env.PROXY_RATE_WINDOW_SECONDS)
    : 60,
};

export const DEFAULT_SUBTITLE_LIMIT: RateLimitConfig = {
  limit: Number(process.env.PROXY_SUBTITLE_RATE_LIMIT) > 0
    ? Number(process.env.PROXY_SUBTITLE_RATE_LIMIT)
    : 60,
  windowSeconds: Number(process.env.PROXY_RATE_WINDOW_SECONDS) > 0
    ? Number(process.env.PROXY_RATE_WINDOW_SECONDS)
    : 60,
};

const windows = new Map<string, { count: number; resetAt: number }>();

export function __resetRateWindows(): void {
  windows.clear();
  allowMemo.clear();
}

export function memoryLimit(
  key: string,
  config: RateLimitConfig,
  now: number = Date.now(),
): RateLimitResult {
  const windowMs = config.windowSeconds * 1000;
  const entry = windows.get(key);

  if (!entry || entry.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    if (windows.size > 5000) {
      for (const [k, v] of windows) if (v.resetAt <= now) windows.delete(k);
    }
    return { allowed: true, retryAfterSeconds: config.windowSeconds };
  }

  entry.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return { allowed: entry.count <= config.limit, retryAfterSeconds };
}

async function upstashLimit(
  url: string,
  token: string,
  key: string,
  config: RateLimitConfig,
  timeoutMs = 1200,
): Promise<RateLimitResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(config.windowSeconds), "NX"],
        ["TTL", key],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Array<{ result?: unknown }>;
    const count = Number(json[0]?.result);
    if (!Number.isFinite(count)) return null;
    const ttl = Number(json[2]?.result);
    return {
      allowed: count <= config.limit,
      retryAfterSeconds: Number.isFinite(ttl) && ttl > 0 ? ttl : config.windowSeconds,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const VERDICT_TTL_MS = 5_000;
const allowMemo = new Map<string, number>();

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  env: Record<string, string | undefined> = process.env,
): Promise<RateLimitResult> {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    const now = Date.now();
    const until = allowMemo.get(key);
    if (until !== undefined && until > now) {
      return { allowed: true, retryAfterSeconds: config.windowSeconds };
    }
    if (until !== undefined) allowMemo.delete(key);

    const r = await upstashLimit(url, token, key, config);
    if (r) {
      if (r.allowed) {
        allowMemo.set(key, now + VERDICT_TTL_MS);
        if (allowMemo.size > 10_000) {
          for (const [k, v] of allowMemo) if (v <= now) allowMemo.delete(k);
        }
      }
      return r;
    }
  }

  return memoryLimit(key, config);
}

export function clientKey(req: { headers: Headers }, scope: string): string {
  const realIp = (req.headers.get("x-real-ip") ?? "").trim();
  if (realIp) return `${scope}:${hashKey(realIp)}`;

  const hops = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  return `${scope}:${hashKey(hops.length ? hops[hops.length - 1]! : "unknown")}`;
}

export function hashKey(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}
