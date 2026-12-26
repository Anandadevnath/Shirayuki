import type { AnimeCardModel } from "@/lib/providers/types";
import { AnimeCard } from "./AnimeCard";
import { Stagger } from "@/components/motion/Stagger";

export function Grid({ items }: { items: AnimeCardModel[] }) {
  return (
    <Stagger variant="rise" items=":scope > .grid > *">
      <div className="grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
        {items.map((a) => (
          <AnimeCard key={a.id} anime={a} />
        ))}
      </div>
    </Stagger>
  );
}
