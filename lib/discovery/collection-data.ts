import { getCategory, getHome } from "@/lib/api";
import { homeBucket, type CollectionDef } from "./collections";
import type { AnimeCardModel } from "@/lib/providers/types";

interface CollectionListing {
  results: AnimeCardModel[];
  currentPage: number;
  totalPages: number;
}

export async function loadCollection(
  def: CollectionDef,
  page: number,
): Promise<CollectionListing> {
  if (def.source === "home") {
    const home = await getHome();
    return {
      results: homeBucket(home, def.key) as AnimeCardModel[],
      currentPage: 1,
      totalPages: 1,
    };
  }
  return getCategory(def.key, page);
}
