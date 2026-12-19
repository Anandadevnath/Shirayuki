"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { SCALE, SPRING } from "@/lib/motion/tokens";

export const TapLink = motion.create(Link);

export const pressProps = {
  whileHover: { scale: SCALE.hover, transition: SPRING.lift },
  whileTap: { scale: SCALE.press, transition: SPRING.snap },
} as const;

export const TapButton = motion.button;
