import type { AnimeCardModel } from "@/lib/providers/types";
import { RailShell } from "@/components/common/RailShell";
import { AnimeCard } from "./AnimeCard";

export function Rail({
  title,
  items,
  href,
}: {
  title: string;
  items: AnimeCardModel[];
  href?: string;
}) {
  if (!items?.length) return null;

  return (
    <RailShell title={title} href={href}>
      {items.map((a) => (
        <div
          key={`${a.id}-${a.episodeNumber ?? ""}`}
          className="w-[44vw] shrink-0 snap-start sm:w-[24vw] md:w-[200px]"
        >
          <AnimeCard anime={a} />
        </div>
      ))}
    </RailShell>
  );
}
