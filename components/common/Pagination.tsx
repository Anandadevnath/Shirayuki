import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function Pagination({
  basePath,
  currentPage,
  totalPages,
  query = {},
}: {
  basePath: string;
  currentPage: number;
  totalPages: number;
  query?: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const params = new URLSearchParams({ ...query });
    if (p !== 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const items: (number | "gap-l" | "gap-r")[] = [];
  if (totalPages <= 7) {
    for (let p = 1; p <= totalPages; p++) items.push(p);
  } else if (currentPage <= 4) {
    items.push(1, 2, 3, 4, 5, "gap-r", totalPages);
  } else if (currentPage >= totalPages - 3) {
    items.push(1, "gap-l");
    for (let p = totalPages - 4; p <= totalPages; p++) items.push(p);
  } else {
    items.push(1, "gap-l", currentPage - 1, currentPage, currentPage + 1, "gap-r", totalPages);
  }

  const btn =
    "grid h-9 min-w-9 place-items-center rounded-sm border border-line px-2 text-sm transition-[color,border-color,transform,background-color] duration-200 ease-out active:scale-95 hover:-translate-y-px";

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      {currentPage > 1 && (
        <Link href={href(currentPage - 1)} className={btn} aria-label="Previous page">
          <ChevronLeft className="size-4" />
        </Link>
      )}
      {items.map((p) =>
        typeof p === "string" ? (
          <span key={p} aria-hidden className="grid h-9 min-w-6 place-items-center text-sm text-faint">
            …
          </span>
        ) : (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === currentPage ? "page" : undefined}
          className={cn(
            btn,
            p === currentPage
              ? "border-frost/50 bg-frost-soft text-frost"
              : "text-muted hover:text-snow",
          )}
        >
          {p}
        </Link>
        ),
      )}
      {currentPage < totalPages && (
        <Link href={href(currentPage + 1)} className={btn} aria-label="Next page">
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  );
}
