import type { LucideIcon } from "lucide-react";
import {
  Clapperboard,
  Clock,
  Flame,
  Layers,
  ListOrdered,
  MonitorPlay,
  RefreshCw,
  Sparkles,
  Star,
  Tv,
  Film,
} from "lucide-react";
import { titleize } from "./format";

/**
 * Page-header copy for the `/category/{id}` surface, keyed by the upstream
 * category id. One route (`app/(browse)/category/[id]/page.tsx`) serves both
 * the navbar destinations (Popular, Airing) and every drawer category, so the
 * title / lede cannot live in the route itself.
 *
 * Ids mirror the ones the UI actually links to (`lib/nav/config.ts`). Any id
 * not listed falls back to `titleize(id)` with no lede, so an
 * unlisted upstream category renders exactly as it did before.
 */
export type CategoryHeaderCopy = {
  title: string;
  lede: string;
  icon: LucideIcon;
};

export const CATEGORY_HEADERS: Record<string, CategoryHeaderCopy> = {
  "most-popular": {
    title: "Most Popular Anime",
    lede: "Discover fan favorites, all-time classics, and the anime everyone is talking about.",
    icon: Flame,
  },
  "top-airing": {
    title: "Currently Airing Anime",
    lede: "Follow ongoing series, discover seasonal standouts, and find your next weekly watch.",
    icon: Sparkles,
  },
  movie: {
    title: "Anime Movies",
    lede: "Feature films and theatrical releases, from studio classics to recent blockbusters.",
    icon: Film,
  },
  tv: {
    title: "TV Series",
    lede: "Long-running and seasonal series across every genre.",
    icon: Tv,
  },
  "subbed-anime": {
    title: "Subbed Anime",
    lede: "Watch in the original Japanese audio with subtitles.",
    icon: MonitorPlay,
  },
  "dubbed-anime": {
    title: "Dubbed Anime",
    lede: "Enjoy anime in English and other dubbed languages.",
    icon: Layers,
  },
  "new-anime": {
    title: "New Releases",
    lede: "The latest additions to the catalogue, newest first.",
    icon: Clock,
  },
  "latest-completed": {
    title: "Latest Completed",
    lede: "Series that have wrapped — binge the full story without waiting for new episodes.",
    icon: ListOrdered,
  },
  "most-favorite": {
    title: "Top Favorites",
    lede: "The titles the community keeps coming back to.",
    icon: Star,
  },
  ova: {
    title: "OVA",
    lede: "Original Video Animation — bonus episodes and side stories.",
    icon: Clapperboard,
  },
  ona: {
    title: "ONA",
    lede: "Original Net Animation — titles released primarily online.",
    icon: Clapperboard,
  },
  special: {
    title: "Specials",
    lede: "Specials, recaps and one-off episodes.",
    icon: Sparkles,
  },
  "recently-updated": {
    title: "Recently Updated",
    lede: "Series that just gained new episodes.",
    icon: RefreshCw,
  },
  "top-upcoming": {
    title: "Upcoming Anime",
    lede: "Announced and upcoming series worth marking on your calendar.",
    icon: Clock,
  },
};

/**
 * Header copy for a category id, falling back to a bare titleized title (no
 * no lede, no icon) for ids the map does not cover.
 */
export function categoryHeader(id: string): Partial<CategoryHeaderCopy> & { title: string } {
  return CATEGORY_HEADERS[id] ?? { title: titleize(id) };
}
