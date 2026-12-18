import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Page-level header used by every browse / grid route (search, genre,
 * category, A–Z, watchlist, schedule). Consolidates the title + optional
 * lede rhythm that was previously hand-rolled per page, so the
 * header-to-content gap is one value everywhere (`--space-header`).
 *
 * No eyebrow/kicker label above the title: the heading carries the page on
 * its own. `lede` is an optional muted paragraph under the title.
 *
 * `icon` (optional) leads the title. The palette has no distinct semantic
 * accent hues, so per-page identity is expressed by icon *choice* rather
 * than by inventing new colors.
 */
export function PageHeader({
  title,
  lede,
  icon: Icon,
  children,
  className,
}: {
  title: ReactNode;
  lede?: ReactNode;
  /** decorative leading icon for the title */
  icon?: LucideIcon;
  /** right-aligned controls (rare on page headers) */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-page">
          {Icon && <Icon className="mr-2 inline size-6 -translate-y-0.5 text-frost" aria-hidden />}
          {title}
        </h1>
        {children}
      </div>
      {lede && <p className="max-w-2xl text-desc text-muted">{lede}</p>}
    </header>
  );
}

/**
 * The single section header used across the home page (and beyond) so every
 * rail / grid / panel shares one rhythm: a display title, then an optional
 * "See all" link and/or controls on the right.
 */
export function SectionHeader({
  title,
  href,
  seeAllLabel = "See all",
  children,
  className,
}: {
  title: string;
  href?: string;
  seeAllLabel?: string;
  /** right-aligned controls (e.g. carousel arrows, period tabs) */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-section">{title}</h2>
      </div>
      {(href || children) && (
        <div className="flex shrink-0 items-center gap-2">
          {href && (
            <Link
              href={href}
              className="tap-24 text-sm text-muted transition-colors hover:text-frost"
            >
              {seeAllLabel}
            </Link>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Cinematic, centred variant — the title flanked by two
 * tapering frost rules, with any controls (tabs, "view more") centred beneath.
 * Used for the framed glass panels where a symmetrical title reads better than
 * the default left-aligned rhythm.
 */
export function CinematicHeader({
  title,
  children,
  titleClassName,
  className,
}: {
  title: string;
  /** centred controls rendered below the title */
  children?: ReactNode;
  titleClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-col items-center gap-2.5 text-center", className)}>
      <div className="flex w-full items-center justify-center gap-4 sm:gap-6">
        <span className="h-px flex-1 bg-gradient-to-r from-transparent via-frost/40 to-frost/70" />
        <h2 className={cn("text-section shrink-0", titleClassName)}>
          {title}
        </h2>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent via-frost/40 to-frost/70" />
      </div>
      {children && <div className="mt-1 flex items-center justify-center gap-2">{children}</div>}
    </div>
  );
}
