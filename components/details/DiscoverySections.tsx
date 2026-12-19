import { withTimeout, getSchedule } from "@/lib/api";
import { airingNow, recentlyAired, scheduleItemToCard } from "@/lib/utils/detail";
import { Rail } from "@/components/anime/Rail";

export async function DiscoverySections({ animeId }: { animeId: string }) {
  const scheduleRes = await withTimeout(getSchedule(), 8_000, "schedule");
  if (!scheduleRes.ok) return null;

  const schedule = scheduleRes.data;
  const ongoing = airingNow(schedule, animeId, 20);
  const trending = recentlyAired(schedule, animeId, 14);

  if (!ongoing.length) return null;

  return (
    <>
      <Rail
        title="Trending"
        items={trending.map(scheduleItemToCard)}
      />
      {ongoing.length > trending.length && (
        <Rail
          title="Ongoing"
          items={ongoing.map(scheduleItemToCard)}
        />
      )}
    </>
  );
}
