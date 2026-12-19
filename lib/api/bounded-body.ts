export const MAX_PLAYLIST_BYTES = 4 * 1024 * 1024;

export const MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;

type BoundedTextResult =
  | { ok: true; text: string }
  | { ok: false; reason: "too_large" | "too_large_declared" | "read_failed" };

export function withinDeclaredSize(contentLength: string | null, max: number): boolean {
  if (contentLength == null) return true;
  if (contentLength.includes(",")) return true;
  const n = Number(contentLength);
  if (!Number.isFinite(n) || n < 0) return true;
  return n <= max;
}

export async function readTextWithinLimit(
  body: ReadableStream<Uint8Array> | null,
  max: number = MAX_PLAYLIST_BYTES,
): Promise<BoundedTextResult> {
  if (!body) return { ok: true, text: "" };

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "read_failed" };
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(merged) };
}
