import { isSafeStorageKey, parseStorageRecord } from "@/lib/storage/sanitize";

const KEY = "shirayuki:completed:v1";
export const COMPLETED_EVENT = "shirayuki:completed";

function read(): Record<string, true> {
  const map: Record<string, true> = Object.create(null);
  if (typeof window === "undefined") return map;
  try {
    const parsed = parseStorageRecord(localStorage.getItem(KEY));
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true) map[k] = true;
    }
  } catch {
  }
  return map;
}

export function isCompleted(id: string): boolean {
  if (!isSafeStorageKey(id)) return false;
  return read()[id] === true;
}

export function setCompleted(id: string, done: boolean) {
  if (typeof window === "undefined") return;
  if (!isSafeStorageKey(id)) return;
  try {
    const map = read();
    if (done) map[id] = true;
    else delete map[id];
    localStorage.setItem(KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(COMPLETED_EVENT));
  } catch {
  }
}
