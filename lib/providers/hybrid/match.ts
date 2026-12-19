export const ALT_PROVIDERS = ["animex", "reanime", "anikoto", "anv"] as const;
export type AltProvider = (typeof ALT_PROVIDERS)[number];

export const ALT_LABELS: Record<AltProvider, string> = {
  animex: "AnimeX",
  reanime: "ReAnime",
  anikoto: "Anikoto",
  anv: "ANV",
};

export interface MatchTarget {
  title: string;
  jname: string | null;
  type: string | null;
  episodes: { sub: number | null; dub: number | null };
}

export interface AltMatch {
  provider: AltProvider;
  altId: string;
  dub: number | null;
}

const ALT_ID_RE = /^[A-Za-z0-9-]{1,200}$/;
const MAX_EPISODE_DRIFT = 2;

function normTitle(s: unknown): string {
  return typeof s === "string"
    ? s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "")
    : "";
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function episodeCounts(e: unknown): { total: number | null; dub: number | null } {
  if (typeof e === "number") return { total: num(e) || null, dub: null };
  if (!e || typeof e !== "object") return { total: null, dub: null };
  const o = e as Record<string, unknown>;
  const total = Math.max(num(o.total) ?? 0, num(o.sub) ?? 0, num(o.dub) ?? 0) || null;
  return { total, dub: num(o.dub) };
}

function altIdOf(provider: AltProvider, r: Record<string, unknown>): string | null {
  let id: unknown;
  if (provider === "anikoto") {
    id = typeof r.url === "string" ? r.url.split("?")[0].split("/").filter(Boolean).pop() : null;
  } else if (provider === "animex") {
    id = r.publicId;
  } else {
    id = r.id;
  }
  return typeof id === "string" && ALT_ID_RE.test(id) ? id : null;
}

export function pickMatch(
  provider: AltProvider,
  target: MatchTarget,
  results: Record<string, unknown>[],
): AltMatch | null {
  const names = new Set([normTitle(target.title), normTitle(target.jname)].filter(Boolean));
  const type = typeof target.type === "string" ? target.type.toUpperCase() : null;
  const total = Math.max(target.episodes.sub ?? 0, target.episodes.dub ?? 0) || null;

  for (const r of results) {
    const aliases = Array.isArray(r.aliases) ? r.aliases : [];
    const rNames = [r.title, r.jname, r.romajiTitle, ...aliases].map(normTitle);
    if (!rNames.some((n) => n && names.has(n))) continue;

    const rTypeRaw = r.type ?? r.format;
    const rType = typeof rTypeRaw === "string" ? rTypeRaw.toUpperCase() : null;
    if (type && rType && type !== rType) continue;

    const c = episodeCounts(r.episodes);
    if (total && c.total && Math.abs(total - c.total) > MAX_EPISODE_DRIFT) continue;

    const altId = altIdOf(provider, r);
    if (altId) return { provider, altId, dub: c.dub };
  }
  return null;
}

export const altServerId = (m: Pick<AltMatch, "provider" | "altId">) => `alt:${m.provider}:${m.altId}`;

export function parseAltServer(nameId: string): Pick<AltMatch, "provider" | "altId"> | null {
  const m = /^alt:([a-z]+):(.+)$/.exec(nameId);
  if (!m || !(ALT_PROVIDERS as readonly string[]).includes(m[1]) || !ALT_ID_RE.test(m[2])) return null;
  return { provider: m[1] as AltProvider, altId: m[2] };
}
