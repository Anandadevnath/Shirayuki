import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { getAZ, safe } from "@/lib/api";
import { DiscoveryBoard } from "@/components/discovery/DiscoveryBoard";
import { AlphabetNav } from "@/components/common/AlphabetNav";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState, ErrorState } from "@/components/common/States";

type Props = {
  params: Promise<{ letter: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page = "1" } = await searchParams;
  return { title: `Browse all anime · Page ${page}` };
}

export default async function BrowsePage({ params, searchParams }: Props) {
  const { letter } = await params;
  const current = decodeURIComponent(letter);
  const { page = "1" } = await searchParams;
  const pageNum = Math.max(1, Number(page) || 1);
  const res = await safe(() => getAZ(current, pageNum));

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-page">
            <Compass className="mr-2 inline size-6 -translate-y-0.5 text-frost" aria-hidden />
            The anime library
          </h1>
          <p className="max-w-2xl text-desc text-muted">
            From timeless classics to the latest releases, discover anime by title.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <AlphabetNav />
          {res.ok && (
            <p className="text-caption text-faint">
              Page {res.data.currentPage.toLocaleString()} of{" "}
              {res.data.totalPages.toLocaleString()} · sorted by popularity
            </p>
          )}
        </div>
      </header>

      <div className="mt-6">
        {!res.ok ? (
          <ErrorState retryHref={`/az/${encodeURIComponent(current)}`} />
        ) : !res.data.results.length ? (
          <EmptyState />
        ) : (
          <div className="flex flex-col gap-8">
            <DiscoveryBoard
              items={res.data.results}
              showHeader={false}
              showCollection={false}
              showToolbar={false}
              pagination={
                <Pagination
                  basePath={`/az/${encodeURIComponent(current)}`}
                  currentPage={res.data.currentPage}
                  totalPages={res.data.totalPages}
                />
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

