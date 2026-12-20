import { usePrefs } from "@/lib/stores/prefs";
import type { PublicSettingsDto } from "@/backend/schemas/serialize";

const STORAGE_KEY = "shirayuki:appearance";

type Appearance = { theme: "dark" | "light" | "system"; reduceMotion: boolean };

function resolveTheme(theme: Appearance["theme"]): "dark" | "light" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyAppearance(a: Appearance) {
  const root = document.documentElement;
  const resolved = resolveTheme(a.theme);
  if (resolved === "light") root.dataset.theme = "light";
  else delete root.dataset.theme;
  root.style.colorScheme = resolved;
  if (a.reduceMotion) root.dataset.reduceMotion = "true";
  else delete root.dataset.reduceMotion;
}

export function applyStoredAppearance() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) applyAppearance(JSON.parse(raw) as Appearance);
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function applySettings(s: PublicSettingsDto) {
  const appearance: Appearance = { theme: s.general.theme as Appearance["theme"], reduceMotion: s.general.reduceMotion };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  applyAppearance(appearance);
  const p = s.playback;
  usePrefs.getState().set({
    category: p.preferredCategory === "dub" ? "dub" : "sub",
    autoSkipIntro: p.autoSkipIntro,
    autoSkipOutro: p.autoSkipOutro,
    autoPlayNext: p.autoPlayNext,
    captions: p.captionsEnabled,
    muted: p.startMuted,
    rate: p.playbackRate,
    seekInterval: p.seekInterval,
    preferredQuality: p.preferredQuality,
    resume: p.resumePlayback,
  });
}

export function clearAppearance() {
  localStorage.removeItem(STORAGE_KEY);
  const root = document.documentElement;
  delete root.dataset.theme;
  delete root.dataset.reduceMotion;
  root.style.colorScheme = "";
}
