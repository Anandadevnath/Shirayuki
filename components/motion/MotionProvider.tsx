"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { DEFAULT_TRANSITION } from "@/lib/motion/tokens";

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={DEFAULT_TRANSITION}>
      {children}
    </MotionConfig>
  );
}
