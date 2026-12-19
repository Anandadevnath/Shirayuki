import Link from "next/link";
import { Play, Plus } from "lucide-react";
import type { SpotlightModel } from "@/lib/providers/types";
import { EpBadges } from "@/components/anime/Badges";
import { SmartImage } from "@/components/ui/SmartImage";

export function FeaturedPick({ item }: { item: SpotlightModel }) {
  if (!item.poster) return null;

  return (
    <section
      aria-label="Featured pick"
      className="relative isolate overflow-hidden rounded-xl border border-frost/15"
    >
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 -z-10 w-full opacity-30 sm:w-[65%] sm:opacity-100 sm:[mask-image:linear-gradient(to_right,transparent,black_55%)]"
      >
        <SmartImage
          src={item.poster}
          alt=""
          fill
          sizes="(min-width:640px) 65vw, 100vw"
          quality={75}
          className="object-cover object-[center_20%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-base/70 via-transparent to-base/20" />
      </div>
      <div className="flex flex-col items-center gap-6 p-6 sm:min-h-[22rem] sm:flex-row sm:items-center sm:p-10 lg:px-14">
        <Link
          href={`/anime/${item.id}`}
          className="relative aspect-[2/3] w-40 shrink-0 sm:hidden overflow-hidden rounded-lg shadow-[var(--shadow-soft)] ring-1 ring-frost/25 transition-transform duration-500 hover:scale-[1.03] "
          aria-label={item.title}
        >
          <SmartImage
            src={item.poster}
            alt=""
            fill
            sizes="160px"
            className="object-cover"
          />
        </Link>
        <div className="min-w-0 flex-1 text-center sm:max-w-[52%] sm:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-frost">
            Editor&apos;s pick
          </p>
          <h2 className="mt-2 line-clamp-2 text-hero font-bold text-snow">{item.title}</h2>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <EpBadges sub={item.episodes.sub} dub={item.episodes.dub} />
            {item.type && <span className="text-sm text-muted">{item.type}</span>}
            {item.quality && <span className="text-sm text-muted">{item.quality}</span>}
          </div>
          {item.description && (
            <p className="mt-4 line-clamp-3 max-w-2xl text-desc text-muted">{item.description}</p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
            <Link
              href={`/watch/${item.id}`}
              className="text-btn flex h-11 items-center gap-2 rounded-[var(--radius-btn)] bg-frost px-5 on-frost transition-transform active:scale-95"
            >
              <Play className="size-4 fill-current" />
              Watch now
            </Link>
            <Link
              href={`/anime/${item.id}`}
              className="text-btn flex h-11 items-center gap-2 rounded-[var(--radius-btn)] border border-line bg-base/40 px-5 text-snow transition-colors hover:border-frost/40 hover:text-frost"
            >
              <Plus className="size-4" />
              Details
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
