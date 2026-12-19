"use client";

import { useEffect, useRef, useState } from "react";

export function useGridColumns(fallback = 2): {
  ref: React.RefObject<HTMLDivElement | null>;
  columns: number;
} {
  const ref = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const tracks = getComputedStyle(el).gridTemplateColumns;
      const count = tracks && tracks !== "none" ? tracks.split(" ").filter(Boolean).length : 0;
      if (count > 0) setColumns(count);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, columns };
}
