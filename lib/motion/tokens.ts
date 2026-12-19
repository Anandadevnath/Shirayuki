import type { Transition, Variants } from "motion/react";

export const DURATION = {
  instant: 0.08,
  fast: 0.18,
  base: 0.28,
  slow: 0.45,
  cinematic: 0.72,
} as const;

export const EASE = {
  out: [0.16, 1, 0.3, 1] as [number, number, number, number],
  inOut: [0.4, 0, 0.2, 1] as [number, number, number, number],
  pop: [0.22, 1.2, 0.36, 1] as [number, number, number, number],
} as const;

export const SPRING: Record<"snap" | "lift" | "tilt" | "panel" | "soft", Transition> = {
  snap: { type: "spring", stiffness: 560, damping: 38, mass: 0.6 },
  lift: { type: "spring", stiffness: 320, damping: 26, mass: 0.9 },
  tilt: { type: "spring", stiffness: 200, damping: 22, mass: 0.8 },
  panel: { type: "spring", stiffness: 260, damping: 30, mass: 0.9 },
  soft: { type: "spring", stiffness: 90, damping: 20, mass: 1.2 },
};

const STAGGER = {
  tight: 0.035,
  base: 0.06,
  loose: 0.09,
} as const;

const STAGGER_MAX = 6;

const OFFSET = {
  hair: 4,
  small: 8,
  base: 14,
  large: 22,
} as const;

export const SCALE = {
  press: 0.97,
  hover: 1.02,
  poster: 1.04,
} as const;

export const DEFAULT_TRANSITION: Transition = {
  duration: DURATION.base,
  ease: EASE.out,
};

export function staggerDelay(index: number, step: number = STAGGER.base): number {
  return Math.min(index, STAGGER_MAX) * step;
}

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
};

export const overlayBackdrop: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1 },
};

export const overlayPanel: Variants = {
  hidden: { opacity: 0, y: OFFSET.small, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1 },
};
