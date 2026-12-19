import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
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

export function SectionTitle({
  id,
  icon,
  children,
  className,
}: {
  id?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span aria-hidden className="h-6 w-1 shrink-0 rounded-full bg-gradient-to-b from-frost to-frost-deep" />
      <h2 id={id} className={cn("text-section flex min-w-0 items-center gap-2", className)}>
        {icon && <span aria-hidden className="inline-flex text-frost">{icon}</span>}
        {children}
      </h2>
    </div>
  );
}

export function SectionHeader({
  title,
  icon,
  href,
  seeAllLabel = "See all",
  children,
  className,
}: {
  title: string;
  icon?: ReactNode;
  href?: string;
  seeAllLabel?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <SectionTitle icon={icon}>{title}</SectionTitle>
      {(href || children) && (
        <div className="flex shrink-0 items-center gap-2">
          {href && (
            <Link
              href={href}
              className="tap-24 group inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-frost"
            >
              {seeAllLabel}
              <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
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
  icon,
  children,
  titleClassName,
  className,
}: {
  title: string;
  icon?: ReactNode;
  children?: ReactNode;
  titleClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <SectionTitle icon={icon} className={titleClassName}>{title}</SectionTitle>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
