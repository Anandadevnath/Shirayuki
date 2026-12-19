"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { cn } from "@/lib/utils/cn";

const BAR_BASE_WIDTH = 44;

export function useTabIndicator(activeKey: string) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef(new Map<string, HTMLElement>());
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);

  const measure = useCallback(() => {
    const track = trackRef.current;
    const btn = btnRefs.current.get(activeKey);
    if (!track || !btn) return;
    const tr = track.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    if (br.width === 0 || tr.width === 0) return;
    const left = br.left - tr.left;
    setBar((prev) =>
      prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.width - br.width) < 0.5
        ? prev
        : { left, width: br.width },
    );
  }, [activeKey]);

  useLayoutEffect(() => {
    measure();
    if (typeof document !== "undefined" && "fonts" in document) {
      document.fonts.ready.then(() => measure()).catch(() => {});
    }
  }, [measure]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(track);
    return () => ro.disconnect();
  }, [measure]);

  const bindTrack = useCallback((el: HTMLDivElement | null) => {
    trackRef.current = el;
  }, []);

  const bindBtn = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) btnRefs.current.set(id, el);
      else btnRefs.current.delete(id);
    },
    [],
  );

  const barStyle: CSSProperties | undefined = bar
    ? ({
        transform: `translateX(${bar.left}px) scaleX(${bar.width / BAR_BASE_WIDTH})`,
      } as CSSProperties)
    : undefined;

  return { bindTrack, bindBtn, barStyle };
}

export function TabBar({
  barStyle,
  className,
}: {
  barStyle: CSSProperties | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "tab-indicator pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-frost",
        className,
      )}
      style={{ width: BAR_BASE_WIDTH, ...barStyle }}
    />
  );
}
