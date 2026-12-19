"use client";

import { useRouter } from "next/navigation";
import { Search, Check, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { CANONICAL_TYPES, resultCaption } from "@/lib/discovery/toolbar-utils";
import { FilterPopover, type FilterOption } from "./FilterPopover";
import { FilterLink } from "./FilterLink";
import { ViewToggle } from "./ViewToggle";

export type SortOption = { value: string; label: string };

interface DiscoveryToolbarProps {
  query: string;
  onQueryChange: (q: string) => void;
  types?: string[];
  typeFilter: string[];
  onTypeChange: (t: string[]) => void;
  genres: { slug: string; name: string }[];
  genreDraft: string[];
  onGenreChange: (g: string[]) => void;
  onApplyGenres: () => void;
  genreLoading?: boolean;
  genresPending?: boolean;
  collection: string;
  onCollectionChange: (id: string) => void;
  collectionOptions: FilterOption[];
  collectionLoading?: boolean;
  onApplyCollection?: () => void;
  collectionPending?: boolean;
  showCollection?: boolean;
  sortOptions: SortOption[];
  sort: string;
  onSortChange: (s: string) => void;
  view?: "grid" | "list";
  onViewChange?: (v: "grid" | "list") => void;
  resultCount: number;
  totalOnPage: number;
  searching?: boolean;
  totalCount?: number;
  active: boolean;
  onClear: () => void;
  className?: string;
}

export function DiscoveryToolbar({
  query,
  onQueryChange,
  typeFilter,
  onTypeChange,
  genres,
  genreDraft,
  onGenreChange,
  onApplyGenres,
  genreLoading = false,
  genresPending = false,
  collection,
  onCollectionChange,
  collectionOptions,
  collectionLoading = false,
  onApplyCollection,
  collectionPending = false,
  showCollection = true,
  sortOptions,
  sort,
  onSortChange,
  view,
  onViewChange,
  resultCount,
  totalOnPage,
  searching,
  totalCount,
  active,
  onClear,
  className,
}: DiscoveryToolbarProps) {
  const router = useRouter();
  const showView = view != null && onViewChange != null;
  const showType = true;
  const typeOptions: FilterOption[] = CANONICAL_TYPES.map((t) => ({
    value: t,
    label: t,
  }));
  const caption = searching
    ? resultCount === totalOnPage
      ? `${resultCount} results`
      : `${resultCount} of ${totalOnPage} results`
    : totalCount != null && resultCount === totalOnPage
      ? `Showing ${totalOnPage.toLocaleString()} of ${totalCount.toLocaleString()} anime`
      : resultCaption(resultCount, totalOnPage);

  const pending = genresPending || collectionPending;
  const busy = genreLoading || collectionLoading;
  const onApply = () => {
    if (genresPending) onApplyGenres();
    if (collectionPending) onApplyCollection?.();
  };

  return (
    <section aria-label="Filter and sort results" className={cn(className)}>
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:flex-nowrap">
        <form
          role="search"
          className="relative min-w-0 flex-[2] basis-48"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) router.push(`/search?q=${encodeURIComponent(query.trim())}`);
          }}
        >
          <label htmlFor="discovery-search" className="sr-only">
            Filter by title
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint"
          />
          <input
            id="discovery-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Filter this page · Enter to search all"
            autoComplete="off"
            className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface pl-9 pr-3 text-sm text-snow outline-none transition-colors duration-200 placeholder:text-faint hover:border-frost/40 focus-visible:border-frost/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost"
          />
        </form>

        {showType && (
          <FilterPopover
            label="Type"
            multiple
            allLabel="All types"
            options={typeOptions}
            value={typeFilter}
            onChange={onTypeChange}
            className="min-w-0 flex-1 basis-36"
          />
        )}

        {genres.length > 0 && (
          <FilterLink
            label="Genre"
            options={genres}
            value={genreDraft}
            onChange={onGenreChange}
            allLabel="All genres"
            className="min-w-0 flex-1 basis-36"
          />
        )}

        {showCollection && (
          <FilterPopover
            label="Status"
            options={collectionOptions}
            value={[collection]}
            restingValue={[collectionOptions[0]?.value ?? collection]}
            onChange={(v) => onCollectionChange(v[0] ?? collection)}
            className="min-w-0 flex-1 basis-36"
          />
        )}

        <FilterPopover
          label="Default"
          options={sortOptions}
          value={[sort]}
          restingValue={["default"]}
          onChange={(v) => onSortChange(v[0] ?? sort)}
          className="min-w-0 flex-1 basis-36"
        />

        {(pending || active) && (
          <button
            type="button"
            onClick={pending ? onApply : onClear}
            aria-busy={busy || undefined}
            className={cn(
              "flex h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-sm)] border px-4 text-sm font-semibold transition-colors duration-200 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-frost",
              pending
                ? "border-frost bg-frost on-frost press"
                : "border-line bg-surface text-muted hover:border-frost/50 hover:text-snow press",
            )}
          >
            {pending ? (
              <Check className={cn("size-4", busy && "animate-pulse")} />
            ) : (
              <X className="size-4" />
            )}
            {pending ? "Apply" : "Clear"}
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="font-accent text-xs text-faint" aria-live="polite">
          {caption}
        </p>
        {showView && <ViewToggle view={view} onChange={onViewChange} />}
      </div>
    </section>
  );
}
