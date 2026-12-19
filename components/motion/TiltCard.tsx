"use client";

import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { SCALE, SPRING } from "@/lib/motion/tokens";
import { useFinePointer } from "@/lib/utils/useMediaQuery";
import { useReducedMotionSSR } from "@/lib/utils/useReducedMotion";
import { cn } from "@/lib/utils/cn";

export function TiltCard({
  children,
  className,
  style,
  maxTilt = 6,
  hoverScale = SCALE.hover,
  perspective = 900,
  liftY = 0,
  glow = true,
  disabled = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  maxTilt?: number;
  hoverScale?: number;
  perspective?: number;
  liftY?: number;
  glow?: boolean;
  disabled?: boolean;
}) {
  const fine = useFinePointer();
  const reduce = useReducedMotionSSR();
  const enabled = fine && !reduce && !disabled;
  const [engaged, setEngaged] = useState(false);
  const live = enabled && engaged;

  const ref = useRef<HTMLDivElement>(null);
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const stx = useSpring(tx, SPRING.tilt);
  const sty = useSpring(ty, SPRING.tilt);

  const rotateY = useTransform(stx, [-0.5, 0.5], [-maxTilt, maxTilt]);
  const rotateX = useTransform(sty, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const glowX = useTransform(stx, [-0.5, 0.5], ["-16%", "16%"]);
  const glowY = useTransform(sty, [-0.5, 0.5], ["-16%", "16%"]);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      tx.set((e.clientX - r.left) / r.width - 0.5);
      ty.set((e.clientY - r.top) / r.height - 0.5);
    },
    [tx, ty],
  );

  const reset = useCallback(() => {
    tx.set(0);
    ty.set(0);
  }, [tx, ty]);

  return (
    <motion.div
      ref={ref}
      className={cn("tilt-card", className)}
      style={
        live
          ? { ...style, rotateX, rotateY, transformPerspective: perspective }
          : style
      }
      onPointerEnter={enabled && !engaged ? () => setEngaged(true) : undefined}
      onPointerMove={enabled ? onPointerMove : undefined}
      onPointerLeave={enabled ? reset : undefined}
      onPointerCancel={enabled ? reset : undefined}
      whileHover={enabled ? { scale: hoverScale, y: liftY, transition: SPRING.lift } : undefined}
    >
      {children}
      {live && glow && (
        <motion.span
          aria-hidden
          className="tilt-glow pointer-events-none absolute -inset-1/3 bg-[radial-gradient(circle_at_center,color-mix(in_oklch,var(--color-frost)_16%,transparent),transparent_62%)]"
          style={{ x: glowX, y: glowY }}
        />
      )}
    </motion.div>
  );
}
