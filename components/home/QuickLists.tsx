import { CircleCheckBig } from "lucide-react";
import Link from "next/link";
import type { AnimeCardModel } from "@/lib/providers/types";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { CinematicHeader } from "@/components/common/SectionHeader";

export function QuickLists({ completed }: { completed: AnimeCardModel[] }) {
  if (!completed.length) return null;

  return (
    <section className="laser-frame laser-live glass flex min-w-0 flex-col rounded-lg p-4 sm:p-5">
      <CinematicHeader title="Latest Completed" icon={<CircleCheckBig className="size-5" />}>
        <Link
          href="/category/latest-completed"
          className="tap-24 text-sm text-muted transition-colors hover:text-frost"
        >
          View more
        </Link>
      </CinematicHeader>
      <div className="grid content-start grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {completed.map((a) => (
          <AnimeCard key={a.id} anime={a} />
        ))}
      </div>
    </section>
  );
}
