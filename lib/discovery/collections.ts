import type { LucideIcon } from "lucide-react";
import {
  Archive,
  CalendarClock,
  Clock,
  Eye,
  Flame,
  Gem,
  LayoutGrid,
  ListOrdered,
  RefreshCw,
  Sparkles,
  Star,
  ThumbsDown,
  TrendingDown,
  TrendingUp,
  Trophy,
  Tv,
} from "lucide-react";

export type CollectionSource = "browse" | "home";

export interface CollectionDef {
  id: string;
  label: string;
  source: CollectionSource;
  key: string;
  title: string;
  lede: string;
  icon: LucideIcon;
}

export const COLLECTIONS: CollectionDef[] = [
  {
    id: "all",
    label: "All Anime",
    source: "browse",
    key: "az-list",
    title: "Browse Anime",
    lede: "Explore anime by genre, type, release status, and more.",
    icon: LayoutGrid,
  },
  {
    id: "popular",
    label: "Popular",
    source: "browse",
    key: "most-popular",
    title: "Most Popular Anime",
    lede: "Discover fan favorites, all-time classics, and the anime everyone is talking about.",
    icon: Flame,
  },
  {
    id: "airing",
    label: "Airing",
    source: "browse",
    key: "top-airing",
    title: "Currently Airing Anime",
    lede: "Follow ongoing series, discover seasonal standouts, and find your next weekly watch.",
    icon: Sparkles,
  },
  {
    id: "top-airing",
    label: "Top Airing",
    source: "home",
    key: "Top Airing",
    title: "Top Airing Anime",
    lede: "The highest-ranked series airing right now.",
    icon: TrendingUp,
  },
  {
    id: "trending",
    label: "Trending",
    source: "home",
    key: "trending",
    title: "Trending Anime",
    lede: "The titles gaining the most momentum across the community right now.",
    icon: TrendingUp,
  },
  {
    id: "most-favorite",
    label: "Most Favorite",
    source: "browse",
    key: "most-favorite",
    title: "Most Favorited Anime",
    lede: "The titles the community keeps coming back to.",
    icon: Star,
  },
  {
    id: "top-rated",
    label: "Top Rated",
    source: "browse",
    key: "top-rated",
    title: "Top Rated Anime",
    lede: "Scored 8.5 and up, most popular first.",
    icon: Trophy,
  },
  {
    id: "overrated",
    label: "Overrated",
    source: "browse",
    key: "overrated",
    title: "Overrated Anime",
    lede: "Popular titles scored only 5.5 to 6.5.",
    icon: TrendingDown,
  },
  {
    id: "underrated",
    label: "Underrated",
    source: "browse",
    key: "underrated",
    title: "Underrated Anime",
    lede: "Well scored series beyond the best-known names.",
    icon: Gem,
  },
  {
    id: "worst-rated",
    label: "Worst Rated",
    source: "browse",
    key: "worst-rated",
    title: "Worst Rated Anime",
    lede: "Series with the lowest scores, under 5.5.",
    icon: ThumbsDown,
  },
  {
    id: "classics",
    label: "Classics",
    source: "browse",
    key: "classics",
    title: "Classic Anime",
    lede: "Highly scored series from 2005 or earlier.",
    icon: Archive,
  },
  {
    id: "most-watched",
    label: "Most Watched",
    source: "browse",
    key: "most-watched",
    title: "Most Watched Anime",
    lede: "The titles the most people watch or have finished.",
    icon: Eye,
  },
  {
    id: "recently-added",
    label: "Recently Added",
    source: "browse",
    key: "new-anime",
    title: "Recently Added",
    lede: "The latest additions to the catalogue, newest first.",
    icon: Clock,
  },
  {
    id: "recently-updated",
    label: "Recently Updated",
    source: "browse",
    key: "recently-updated",
    title: "Recently Updated",
    lede: "Series that just gained new episodes.",
    icon: RefreshCw,
  },
  {
    id: "upcoming",
    label: "Upcoming",
    source: "browse",
    key: "top-upcoming",
    title: "Upcoming Anime",
    lede: "Announced and upcoming series worth marking on your calendar.",
    icon: CalendarClock,
  },
  {
    id: "completed",
    label: "Completed",
    source: "browse",
    key: "latest-completed",
    title: "Completed Anime",
    lede: "Series that have wrapped — binge the full story without waiting for new episodes.",
    icon: ListOrdered,
  },
  {
    id: "latest-episodes",
    label: "Latest Episodes",
    source: "home",
    key: "Latest Episode",
    title: "Latest Episodes",
    lede: "The most recently released episodes across the catalogue.",
    icon: Tv,
  },
];

export const DEFAULT_COLLECTION_ID = "all";

const BY_ID = new Map(COLLECTIONS.map((c) => [c.id, c]));
const BY_BROWSE_KEY = new Map<string, CollectionDef>();
for (const c of COLLECTIONS) {
  if (c.source === "browse" && !BY_BROWSE_KEY.has(c.key)) BY_BROWSE_KEY.set(c.key, c);
}

export function collectionById(id: string): CollectionDef | undefined {
  return BY_ID.get(id);
}

export function defaultCollection(): CollectionDef {
  return BY_ID.get(DEFAULT_COLLECTION_ID) as CollectionDef;
}

export function collectionForBrowseKey(slug: string): CollectionDef | undefined {
  return BY_BROWSE_KEY.get(slug);
}

export const HOME_COLLECTION_KEYS = new Set(
  COLLECTIONS.filter((c) => c.source === "home").map((c) => c.key),
);

export function homeBucket(
  home: { trending: unknown[]; topAiring: unknown[]; latestEpisodes: unknown[] },
  key: string,
): unknown[] {
  switch (key) {
    case "trending":
      return home.trending;
    case "Top Airing":
      return home.topAiring;
    case "Latest Episode":
      return home.latestEpisodes;
    default:
      return [];
  }
}

const CANONICAL_CATEGORY_PATH = "/category";

export function collectionPath(id: string): string {
  const def = BY_ID.get(id);
  if (!def || def.id === DEFAULT_COLLECTION_ID) return CANONICAL_CATEGORY_PATH;
  if (def.source === "browse") return `/category/${def.key}`;
  return `${CANONICAL_CATEGORY_PATH}?collection=${encodeURIComponent(def.id)}`;
}
