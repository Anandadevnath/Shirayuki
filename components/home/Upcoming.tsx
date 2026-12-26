import Link from "next/link";
import { CalendarClock } from "lucide-react";
import type { AnimeCardModel } from "@/lib/providers/types";
import { TypePill } from "@/components/anime/Badges";
import { RailShell } from "@/components/common/RailShell";
import { SmartImage } from "@/components/ui/SmartImage";

export function Upcoming({ items }: { items: AnimeCardModel[] }) {
  if (!items.length) return null;

  return (
    <RailShell title="Top Upcoming" icon={<CalendarClock className="size-5" />}>
      {items.map((a, i) => (
        <Link
          key={`${a.id}-${i}`}
          href={`/anime/${a.id}`}
          title={a.title}
          className="group block w-[40vw] shrink-0 snap-start rounded-[var(--radius-sm)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost sm:w-[23vw] md:w-[190px]"
        >
          <div className="relative aspect-[2/3] transform-gpu overflow-hidden rounded-[var(--radius-sm)] bg-surface-2 transition-transform duration-200 ease-out group-hover:-translate-y-1.5 motion-reduce:transform-none">
            {a.poster ? (
              <SmartImage
                src={a.poster}
                alt=""
                fill
                sizes="(max-width:640px) 40vw, 190px"
                className="object-cover group-hover:scale-105"
              />
            ) : (
              <div className="grid h-full place-items-center text-faint">No image</div>
            )}
            <span className="absolute left-2 top-2 rounded-md bg-base/85 px-2 py-0.5 font-accent text-xs font-semibold text-frost">
              #{a.rank ?? i + 1}
            </span>
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-2 bg-gradient-to-t from-base via-base/85 to-transparent p-3 pt-16">
              <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-snow group-hover:text-frost">
                {a.title}
              </h3>
              <TypePill type={a.type?.replace(/\s*\(.*\)$/, "")} />
            </div>
            <span aria-hidden className="absolute inset-0 rounded-[var(--radius-sm)] ring-1 ring-inset ring-white/10" />
          </div>
        </Link>
      ))}
    </RailShell>
  );
}
