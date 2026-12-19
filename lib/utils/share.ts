export async function shareAnime(
  anime: { id: string; title: string },
  notify: (message: string) => void,
): Promise<void> {
  const url =
    typeof window !== "undefined"
      ? `${window.location.origin}/anime/${anime.id}`
      : `/anime/${anime.id}`;
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title: anime.title, url });
      return;
    }
  } catch {}
  try {
    await navigator.clipboard.writeText(url);
    notify("Link copied");
  } catch {
    notify("Couldn't copy link");
  }
}
