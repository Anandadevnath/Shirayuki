"use client";

import { useEffect, useState } from "react";
import { parseVtt, findCue, type VttCue } from "@/lib/subtitle/vtt";

interface SubtitleOverlayProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  src: string | null;
  visible: boolean;
  controlsVisible?: boolean;
}

export function SubtitleOverlay({
  videoRef,
  src,
  visible,
  controlsVisible = false,
}: SubtitleOverlayProps) {
  const [cues, setCues] = useState<VttCue[]>([]);
  const [active, setActive] = useState<VttCue | null>(null);

  useEffect(() => {
    if (!src) {
      setCues([]);
      setActive(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(src);
        if (!res.ok) return;
        const text = await res.text();
        if (cancelled) return;
        setCues(parseVtt(text));
      } catch {
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    if (!visible || !cues.length) {
      setActive(null);
      return;
    }
    let raf = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        const cue = findCue(cues, v.currentTime);
        setActive((prev) => (prev === cue ? prev : cue));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible, cues, videoRef]);

  if (!visible || !active) return null;

  const bottomOffset = controlsVisible ? 96 : 32;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-10 flex justify-center px-4 transition-[bottom] duration-200 ease-out"
      style={{
        bottom: `${bottomOffset}px`,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      aria-hidden="true"
    >
      <div
        className="text-center font-sans leading-snug text-white"
        style={{
          maxWidth: "80%",
          fontSize: "clamp(1.1rem, 2.2vw, 1.5rem)",
          fontWeight: 500,
          letterSpacing: "0.005em",
          textShadow:
            "0 1px 2px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85), 0 2px 4px rgba(0,0,0,0.9)",
          whiteSpace: "pre-wrap",
        }}
      >
        {active.text}
      </div>
    </div>
  );
}
