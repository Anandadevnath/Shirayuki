export function largeCovers(body: unknown): Map<number, string> {
  const media = (
    body as { data?: { Page?: { media?: { id?: unknown; coverImage?: { extraLarge?: unknown } }[] } } } | null
  )?.data?.Page?.media;
  const covers = new Map<number, string>();
  for (const m of Array.isArray(media) ? media : []) {
    const url = m?.coverImage?.extraLarge;
    if (typeof m?.id === "number" && typeof url === "string" && url.startsWith("https://s4.anilist.co/")) {
      covers.set(m.id, url);
    }
  }
  return covers;
}
