"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Prefs {
  category: "sub" | "dub";
  serverId: string | null;
  autoSkipIntro: boolean;
  autoSkipOutro: boolean;
  autoPlayNext: boolean;
  autoPlay: boolean;
  captions: boolean;
  volume: number;
  muted: boolean;
  rate: number;
  seekInterval: number;
  preferredQuality: string;
  resume: boolean;
  set: (p: Partial<Omit<Prefs, "set">>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      category: "sub",
      serverId: null,
      autoSkipIntro: true,
      autoSkipOutro: true,
      autoPlayNext: true,
      autoPlay: false,
      captions: true,
      volume: 1,
      muted: false,
      rate: 1,
      seekInterval: 10,
      preferredQuality: "auto",
      resume: true,
      set: (p) => set(p),
    }),
    { name: "shirayuki:prefs" },
  ),
);
