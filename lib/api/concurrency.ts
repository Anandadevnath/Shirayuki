import type { Result } from "../providers/types";

export async function safe<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Unknown error";
    if (process.env.NODE_ENV !== "production") console.warn("[api]", error);
    return { ok: false, error };
  }
}

export function withTimeout<T>(
  p: Promise<T>,
  ms: number,
  label = "request",
): Promise<Result<T>> {
  return new Promise<Result<T>>((resolve) => {
    const t = setTimeout(
      () => resolve({ ok: false, error: `${label} timed out after ${ms}ms` }),
      ms,
    );
    p.then(
      (data) => {
        clearTimeout(t);
        resolve({ ok: true, data });
      },
      (err) => {
        clearTimeout(t);
        resolve({ ok: false, error: err instanceof Error ? err.message : "Unknown error" });
      },
    );
  });
}
