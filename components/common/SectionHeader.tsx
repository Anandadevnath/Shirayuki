import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function PageHeader({
  title,
  lede,
  icon: Icon,
  children,
  className,
}: {
  title: ReactNode;
  lede?: ReactNode;
  icon?: LucideIcon;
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

export function CinematicHeader({
  title,
  children,
  titleClassName,
  className,
}: {
  title: string;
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
