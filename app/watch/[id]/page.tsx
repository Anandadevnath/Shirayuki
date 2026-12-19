import { notFound } from "next/navigation";
import { getEpisodes, safe } from "@/lib/api";
import { WatchRedirectClient } from "./WatchRedirectClient";

export default async function WatchRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const res = await safe(() => getEpisodes(id));
  const episodes = res.ok ? res.data.episodes : [];
  if (!episodes.length) notFound();
  const episodeIds = episodes.map((e) => e.episodeId);
  return <WatchRedirectClient animeId={id} episodeIds={episodeIds} />;
}
