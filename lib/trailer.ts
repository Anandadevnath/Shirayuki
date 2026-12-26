export function youtubeTrailerId(body: unknown): string | null {
  const trailer = (body as { data?: { Media?: { trailer?: { id?: unknown; site?: unknown } } } } | null)?.data
    ?.Media?.trailer;
  if (trailer?.site !== "youtube" || typeof trailer.id !== "string") return null;
  return /^[\w-]{11}$/.test(trailer.id) ? trailer.id : null;
}
