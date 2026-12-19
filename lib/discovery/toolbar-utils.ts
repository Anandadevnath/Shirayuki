interface FilterableItem {
  title: string;
  type?: string | null;
}

export type DiscoverySort = "default" | "title-asc" | "title-desc" | "rank";

export const CANONICAL_TYPES: string[] = [
  "Movie",
  "Music",
  "ONA",
  "OVA",
  "Special",
  "TV",
  "TV_SHORT",
  "TV Special",
];

export const SORT_MENU: { value: string; label: string; supported: boolean }[] = [
  { value: "default", label: "Default", supported: true },
  { value: "latest-updated", label: "Latest Updated", supported: false },
  { value: "latest-added", label: "Latest Added", supported: false },
  { value: "score", label: "Score", supported: false },
  { value: "title-asc", label: "Name A–Z", supported: true },
  { value: "release-date", label: "Release Date", supported: false },
  { value: "most-viewed", label: "Most Viewed", supported: false },
  { value: "episodes", label: "Number of episodes", supported: false },
];

type TypeFilter = string[];

interface DiscoveryFilterState {
  query: string;
  type: TypeFilter;
}

export function compareTitle(a: FilterableItem, b: FilterableItem): number {
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

export function distinctTypes(items: FilterableItem[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    const t = it.type?.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

export function hasTypeChoice(types: string[]): boolean {
  return types.length > 1;
}

export function hasRank(items: ({ rank?: number | null })[]): boolean {
  return items.some((it) => it.rank != null);
}

function matchesQuery(item: FilterableItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return item.title.toLowerCase().includes(q);
}

function matchesType(item: FilterableItem, type: TypeFilter): boolean {
  if (type.length === 0) return true;
  const cardType = (item.type?.trim() ?? "").toLowerCase();
  return type.some((t) => t.toLowerCase() === cardType);
}

export function hasActiveFilters({ query, type }: DiscoveryFilterState): boolean {
  return query.trim() !== "" || type.length > 0;
}

export function applyDiscoveryFilters<T extends FilterableItem>(
  items: T[],
  { query, type }: DiscoveryFilterState,
): T[] {
  if (!hasActiveFilters({ query, type })) return items;
  return items.filter((it) => matchesQuery(it, query) && matchesType(it, type));
}

export function sortItems<T extends FilterableItem & { rank?: number | null }>(
  items: T[],
  sort: DiscoverySort,
): T[] {
  const out = items.slice();
  switch (sort) {
    case "title-desc":
      return out.sort((a, b) => compareTitle(b, a));
    case "rank":
      return out.sort((a, b) => {
        const ra = a.rank ?? Number.POSITIVE_INFINITY;
        const rb = b.rank ?? Number.POSITIVE_INFINITY;
        if (ra !== rb) return ra - rb;
        return compareTitle(a, b);
      });
    case "title-asc":
      return out.sort(compareTitle);
    case "default":
    default:
      return out;
  }
}

export function resultCaption(resultCount: number, totalOnPage: number): string {
  const noun = totalOnPage === 1 ? "title" : "titles";
  if (resultCount === totalOnPage) return `${totalOnPage} ${noun}`;
  return `${resultCount} of ${totalOnPage} ${noun} on this page`;
}

export function sameSelection(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((v) => set.has(v));
}

export function unionById<T extends { id: string }>(lists: T[][]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}
