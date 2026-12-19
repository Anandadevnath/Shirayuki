import { promises as dns } from "node:dns";
import net from "node:net";
import http from "node:http";
import https from "node:https";

type ProxyUrlResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

const MAX_REDIRECTS = 3;

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".intranet",
  ".localdomain",
  ".home.arpa",
  ".lan",
  ".corp",
  ".private",
];

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "kubernetes.internal",
]);

function isPublicIpv4(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number) as [number, number, number, number];
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;
  if (a === 0) return false;
  if (a === 10) return false;
  if (a === 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 192 && b === 0 && c === 0) return false;
  if (a === 192 && b === 0 && c === 2) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}

function isPublicIpv6(ip: string): boolean {
  const addr = ip.toLowerCase().split("%")[0] ?? "";
  if (!addr.includes(":")) return false;
  if (addr === "::" || addr === "::1") return false;
  if (/^::[0-9a-f:]*$/.test(addr) && addr.split(":").filter(Boolean).length <= 5) {
    return false;
  }
  const hextet = parseInt(addr.split(":")[0] || "0", 16);
  if (Number.isNaN(hextet)) return false;
  if ((hextet & 0xfe00) === 0xfc00) return false;
  if ((hextet & 0xffc0) === 0xfe80) return false;
  if ((hextet & 0xff00) === 0xff00) return false;
  if (addr.startsWith("2001:db8:")) return false;
  if (addr.startsWith("64:ff9b:")) return false;
  return true;
}

export function isPublicIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPublicIpv4(ip);
  if (version === 6) return isPublicIpv6(ip);
  return false;
}

const dnsCache = new Map<string, { ok: boolean; expires: number }>();
const DNS_TTL_MS = 60_000;

async function resolvesToPublic(hostname: string): Promise<boolean> {
  if (net.isIP(hostname) !== 0) return isPublicIp(hostname);
  const cached = dnsCache.get(hostname);
  if (cached && cached.expires > Date.now()) return cached.ok;
  let ok = false;
  try {
    const addrs = await dns.lookup(hostname, { all: true, verbatim: true });
    ok = addrs.length > 0 && addrs.every((a) => isPublicIp(a.address));
  } catch {
    ok = false;
  }
  dnsCache.set(hostname, { ok, expires: Date.now() + DNS_TTL_MS });
  return ok;
}

async function resolveAll(hostname: string): Promise<Array<{ address: string; family: number }> | null> {
  try {
    const addrs = await dns.lookup(hostname, { all: true, verbatim: true });
    return addrs.map((a) => ({ address: a.address, family: a.family }));
  } catch {
    return null;
  }
}

function pinnedLookup(validated: Array<{ address: string; family: number }>) {
  return (
    _hostname: string,
    _options: unknown,
    cb: (err: NodeJS.ErrnoException | null, address: string | Array<{ address: string; family: number }>, family?: number) => void,
  ) => {
    const first = validated[0];
    if (!first) {
      cb(new Error("no validated address"), "", 0);
      return;
    }
    cb(null, first.address, first.family);
  };
}

function nodeStreamToWeb(stream: http.IncomingMessage): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
      stream.on("end", () => controller.close());
      stream.on("error", (err) => controller.error(err));
    },
    cancel() {
      stream.destroy();
    },
  });
}

async function pinnedFetch(
  target: URL,
  headers: Record<string, string>,
  validated: Array<{ address: string; family: number }>,
  signal: AbortSignal,
): Promise<Response> {
  const isHttps = target.protocol === "https:";
  const mod = isHttps ? https : http;

  return await new Promise<Response>((resolve, reject) => {
    const req = mod.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (isHttps ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method: "GET",
        headers,
        ...(isHttps ? { servername: target.hostname } : {}),
        lookup: pinnedLookup(validated) as never,
        signal,
      },
      (res) => {
        const outHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (Array.isArray(v)) for (const vv of v) outHeaders.append(k, vv);
          else if (v != null) outHeaders.set(k, v);
        }
        const status = res.statusCode ?? 502;
        const body =
          status >= 300 && status < 400 ? null : nodeStreamToWeb(res);
        resolve(new Response(body, { status, headers: outHeaders }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function validateProxyUrl(raw: string | null | undefined): Promise<ProxyUrlResult> {
  if (!raw) return { ok: false, reason: "missing url" };

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, reason: "unparsable url" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: `scheme not allowed: ${url.protocol}` };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "credentials in url" };
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return { ok: false, reason: "empty host" };
  if (BLOCKED_HOSTS.has(host)) return { ok: false, reason: "blocked host" };
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, reason: "blocked host suffix" };
  }
  if (net.isIP(host) === 0 && !host.includes(".")) {
    return { ok: false, reason: "single-label host" };
  }

  if (!(await resolvesToPublic(host))) {
    return { ok: false, reason: "host does not resolve to a public address" };
  }
  return { ok: true, url };
}

export function sanitizeReferer(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

type GuardedFetchResult =
  | { ok: true; res: Response; url: URL }
  | { ok: false; status: number; reason: string };

const GUARDED_FETCH_TIMEOUT_MS = 15_000;

export async function fetchGuarded(
  rawUrl: string | null | undefined,
  headers: Record<string, string>,
  timeoutMs: number = GUARDED_FETCH_TIMEOUT_MS,
): Promise<GuardedFetchResult> {
  const initial = await validateProxyUrl(rawUrl);
  if (!initial.ok) return { ok: false, status: 400, reason: initial.reason };

  let current = initial.url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      const host = current.hostname.toLowerCase().replace(/^\[|\]$/g, "");
      const usePin = net.isIP(host) === 0;
      if (usePin) {
        const validated = await resolveAll(host);
        if (validated && validated.every((a) => isPublicIp(a.address))) {
          try {
            res = await pinnedFetch(current, headers, validated, controller.signal);
          } catch {
            res = await fetch(current.toString(), {
              headers,
              redirect: "manual",
              signal: controller.signal,
            });
          }
        } else {
          return { ok: false, status: 502, reason: "host did not resolve to a public address" };
        }
      } else {
        res = await fetch(current.toString(), {
          headers,
          redirect: "manual",
          signal: controller.signal,
        });
      }
    } catch {
      return { ok: false, status: 502, reason: "upstream fetch failed" };
    } finally {
      clearTimeout(timer);
    }

    if (res.status < 300 || res.status >= 400 || res.status === 304) {
      return { ok: true, res, url: current };
    }

    const location = res.headers.get("location");
    try {
      res.body?.cancel();
    } catch {
    }
    if (!location) return { ok: true, res, url: current };
    if (hop === MAX_REDIRECTS) {
      return { ok: false, status: 502, reason: "too many redirects" };
    }

    let next: URL;
    try {
      next = new URL(location, current);
    } catch {
      return { ok: false, status: 502, reason: "unparsable redirect" };
    }
    const revalidated = await validateProxyUrl(next.toString());
    if (!revalidated.ok) {
      return { ok: false, status: 502, reason: `redirect blocked: ${revalidated.reason}` };
    }
    current = revalidated.url;
  }
  return { ok: false, status: 502, reason: "too many redirects" };
}
