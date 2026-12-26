import type { LucideIcon } from "lucide-react";
import {
  CalendarClock,
  Clock,
  Compass,
  Clapperboard,
  Film,
  Home,
  Info,
  LayoutGrid,
  ListOrdered,
  MonitorPlay,
  Layers,
  ShieldCheck,
  Settings,
  Sparkles,
  Star,
  Tv,
  Trophy,
  TrendingDown,
  Gem,
  ThumbsDown,
  Archive,
  Eye,
} from "lucide-react";

type NavSurface = "navbar" | "drawer" | "reach";

type NavItem = {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  hint?: string;
  surfaces: NavSurface[];
};

type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export const NAVBAR_ITEMS: NavItem[] = [
  { id: "home", label: "Home", href: "/", icon: Home, surfaces: ["navbar", "reach"] },
  { id: "category", label: "Category", href: "/category", icon: LayoutGrid, surfaces: ["navbar", "reach"] },
  { id: "schedule", label: "Schedule", href: "/schedule", icon: CalendarClock, surfaces: ["navbar", "reach"] },
  { id: "browse", label: "Browse A–Z", href: "/az/all", icon: Compass, surfaces: ["navbar", "reach"] },
];

const DRAWER_GROUPS: NavGroup[] = [
  {
    id: "main",
    label: "Navigate",
    items: [],
  },
  {
    id: "categories",
    label: "Browse by category",
    items: [
      { id: "movies", label: "Movies", href: "/category/movie", icon: Film, surfaces: ["drawer"] },
      { id: "tv", label: "TV Series", href: "/category/tv", icon: Tv, surfaces: ["drawer"] },
      { id: "subbed", label: "Subbed Anime", href: "/category/subbed-anime", icon: MonitorPlay, surfaces: ["drawer"] },
      { id: "dubbed", label: "Dubbed Anime", href: "/category/dubbed-anime", icon: Layers, surfaces: ["drawer"] },
      { id: "new", label: "New Releases", href: "/category/new-anime", icon: Clock, surfaces: ["drawer"] },
      { id: "completed", label: "Completed", href: "/category/latest-completed", icon: ListOrdered, surfaces: ["drawer"] },
      { id: "favorites", label: "Top Favorites", href: "/category/most-favorite", icon: Star, surfaces: ["drawer"] },
      { id: "ova", label: "OVA", href: "/category/ova", icon: Clapperboard, surfaces: ["drawer"] },
      { id: "ona", label: "ONA", href: "/category/ona", icon: Clapperboard, surfaces: ["drawer"] },
      { id: "special", label: "Specials", href: "/category/special", icon: Sparkles, surfaces: ["drawer"] },
    ],
  },
  {
    id: "rankings",
    label: "Rankings",
    items: [
      { id: "top-rated", label: "Top Rated", href: "/category/top-rated", icon: Trophy, surfaces: ["drawer"] },
      { id: "overrated", label: "Overrated", href: "/category/overrated", icon: TrendingDown, surfaces: ["drawer"] },
      { id: "underrated", label: "Underrated", href: "/category/underrated", icon: Gem, surfaces: ["drawer"] },
      { id: "worst-rated", label: "Worst Rated", href: "/category/worst-rated", icon: ThumbsDown, surfaces: ["drawer"] },
      { id: "classics", label: "Classics", href: "/category/classics", icon: Archive, surfaces: ["drawer"] },
      { id: "most-watched", label: "Most Watched", href: "/category/most-watched", icon: Eye, surfaces: ["drawer"] },
    ],
  },
  {
    id: "utilities",
    label: "Library",
    items: [
      { id: "watchlist", label: "My Watchlist", href: "/watchlist", icon: ListOrdered, surfaces: ["drawer"], hint: "Continue watching" },
      { id: "genres", label: "Genres", href: "/genre/action", icon: LayoutGrid, surfaces: ["drawer"], hint: "Browse by genre" },
      { id: "settings", label: "Settings", href: "/settings", icon: Settings, surfaces: ["drawer"], hint: "Account, playback & sync" },
    ],
  },
  {
    id: "info",
    label: "About",
    items: [
      { id: "terms", label: "Terms of Service", href: "/terms", icon: Info, surfaces: ["drawer"] },
      { id: "privacy", label: "Privacy Policy", href: "/privacy", icon: ShieldCheck, surfaces: ["drawer"] },
      { id: "dmca", label: "DMCA", href: "/dmca", icon: Info, surfaces: ["drawer"] },
    ],
  },
];

export function visibleDrawerGroups(railVisible: boolean): NavGroup[] {
  return DRAWER_GROUPS.map((group) => {
    if (group.id !== "main") return group;
    return railVisible ? { ...group, items: [] } : { ...group, items: NAVBAR_ITEMS };
  }).filter((group) => group.items.length > 0);
}

function normalizePath(href: string): string {
  const path = href.split(/[?#]/, 1)[0] ?? "";
  const trimmed = path.replace(/\/+$/, "");
  return (trimmed === "" ? "/" : trimmed).toLowerCase();
}

function assertNavUniqueness(
  navbar: NavItem[] = NAVBAR_ITEMS,
): void {
  const occurrences = (items: NavItem[]) => {
    const seen = new Map<string, string>();
    for (const item of items) {
      const key = normalizePath(item.href);
      const prior = seen.get(key);
      if (prior) {
        throw new Error(
          `Nav duplicate: "${item.id}" and "${prior}" both resolve to ${key}.`,
        );
      }
      seen.set(key, item.id);
    }
    return seen;
  };

  const rail = occurrences(navbar.filter((i) => i.surfaces.includes("navbar")));
  for (const g of visibleDrawerGroups(true)) {
    for (const item of g.items) {
      const key = normalizePath(item.href);
      const clash = rail.get(key);
      if (clash) {
        throw new Error(
          `Nav duplicate (wide): drawer "${item.id}" duplicates navbar "${clash}" at ${key}.`,
        );
      }
    }
  }

  for (const g of visibleDrawerGroups(false)) {
    occurrences(g.items);
  }
}

assertNavUniqueness();

export function isActive(pathname: string, href: string): boolean {
  const target = normalizePath(href);
  const current = normalizePath(pathname);
  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}
