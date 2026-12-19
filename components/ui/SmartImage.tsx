"use client";

import Image, { type ImageProps } from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

type LoadState =
  | "loading"
  | "ready"
  | "cached"
  | "error";

export function SmartImage({
  className,
  wrapperClassName,
  alt,
  onLoad,
  onError,
  ...props
}: ImageProps & { wrapperClassName?: string }) {
  const [state, setState] = useState<LoadState>("loading");
  const ref = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    const img = ref.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0 && state === "loading") {
      setState("cached");
    } else if (img.complete && img.naturalWidth === 0 && state === "loading") {
      setState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span aria-hidden className={cn("absolute inset-0 overflow-hidden", wrapperClassName)}>
      <Image
        {...props}
        ref={ref}
        alt={alt}
        className={cn(state === "error" && "opacity-0", className)}
        onLoad={(e) => {
          onLoad?.(e);
          setState((s) => (s === "loading" ? "ready" : s));
        }}
        onError={(e) => {
          onError?.(e);
          setState((s) => (s === "error" ? s : "error"));
        }}
      />
      {(state === "loading" || state === "ready") && (
        <span
          className={cn(
            "img-shimmer absolute inset-0 bg-surface-2 shimmer-loop",
            state === "ready" && "shimmer-stack",
          )}
          onAnimationEnd={(e) => {
            if (e.animationName === "shimmer-stack-out") setState("cached");
          }}
        />
      )}
      {state === "error" && (
        <span className="absolute inset-0 bg-surface-2" />
      )}
    </span>
  );
}
