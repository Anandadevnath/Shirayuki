import type { ReactNode } from "react";
import { PageHeader } from "@/components/common/SectionHeader";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-[var(--space-header)]">
      <PageHeader title={title} lede={`Last updated ${updated}`} />
      <div className="stagger-rise max-w-3xl space-y-6 text-body leading-relaxed text-muted [&_h2]:text-title [&_h2]:font-semibold [&_h2]:text-snow [&_a]:text-frost [&_a]:underline [&_a]:underline-offset-2 [&_li]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}
