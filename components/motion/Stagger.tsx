"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

const FROM = {
  left: { opacity: 0, transform: "translateX(-56px)" },
  right: { opacity: 0, transform: "translateX(72px)" },
  wave: { opacity: 0, transform: "scale(0.8)" },
  rise: { opacity: 0, transform: "translateY(32px)" },
  side: { opacity: 0, transform: "translateX(-40px)" },
  flip: { opacity: 0, transform: "perspective(800px) rotateX(-70deg)" },
};

export function Stagger({
  variant,
  items,
  children,
}: {
  variant: keyof typeof FROM;
  items: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (
      document.documentElement.dataset.reduceMotion === "true" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const els = Array.from(ref.current?.querySelectorAll<HTMLElement>(items) ?? []);
    const root = els[0]?.parentElement;
    if (!root) return;
    const anims = els.map((el, i) => {
      const anim = el.animate([FROM[variant], { opacity: 1, transform: "none" }], {
        duration: 500,
        delay: Math.min(i, 11) * 70,
        easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        fill: "backwards",
      });
      anim.pause();
      return anim;
    });
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        anims.forEach((a) => a.play());
        io.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      anims.forEach((a) => a.cancel());
    };
  }, [variant, items]);

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
