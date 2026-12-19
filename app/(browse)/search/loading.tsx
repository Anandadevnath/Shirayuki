import { GridSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-[var(--space-header)]">
      <div className="h-8 w-56 rounded-md bg-surface-2 shimmer-loop" />
      <div className="h-12 rounded-md bg-surface-2 shimmer-loop" />
      <GridSkeleton count={24} />
    </div>
  );
}
