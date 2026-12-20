export function safeNext(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/^\/(login)(\/|\?|$)/.test(value)) return fallback;
  return value;
}
