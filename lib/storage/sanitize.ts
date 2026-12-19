export const UNSAFE_STORAGE_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

export function isSafeStorageKey(key: unknown): key is string {
  return typeof key === "string" && key.length > 0 && !UNSAFE_STORAGE_KEYS.has(key);
}

export function parseStorageRecord(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (!isSafeStorageKey(k)) continue;
    out[k] = v;
  }
  return out;
}

export function safeFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function safeStringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}
