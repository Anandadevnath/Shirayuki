"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { AZ_LETTERS, azLabel } from "@/lib/utils/format";

export function AlphabetNav({ className }: { className?: string }) {
  const pathname = usePathname() ?? "";
  const active = pathname.startsWith("/az/")
    ? decodeURIComponent(pathname.slice("/az/".length).split("/")[0] ?? "")
    : "";

  const base =
    "flex h-10 w-full items-center justify-center gap-1 rounded-[var(--radius-btn)] text-sm font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost";

  return (
    <nav
      aria-label="Browse A–Z"
      className={cn(
        "grid grid-cols-7 gap-1 sm:grid-cols-14 xl:grid-cols-28",
        className,
      )}
    >
      {AZ_LETTERS.map((letter) => {
        const isActive = letter === active;
                return (
          <Link
            key={letter}
            href={`/az/${letter}`}
            aria-current={isActive ? "page" : undefined}
            aria-label={`Browse titles starting with ${azLabel(letter)}`}
            className={cn(
              base,
              isActive
                ? "bg-frost-soft text-frost"
                : "text-muted hover:bg-white/[0.06] hover:text-snow",
            )}
          >
            {letter === "all" ? <LayoutGrid className="size-3.5" aria-hidden /> : null}
            {letter === "all" ? <span className="sr-only">All</span> : azLabel(letter)}
          </Link>
        );
      })}
    </nav>
  );
}
