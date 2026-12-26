import type {
  CharacterModel,
  VoiceActorModel,
  VoiceActorProfileModel,
} from "../types";

export function groupVoiceActors(
  characters: CharacterModel[],
): VoiceActorProfileModel[] {
  const index = new Map<string, number>();
  const out: VoiceActorProfileModel[] = [];

  for (const c of characters) {
    const vas = collectVas(c);

    for (const va of vas) {
      const key = va.id != null ? `id:${va.id}` : `name:${va.name ?? ""}`;
      const charEntry = { id: c.id, name: c.name, role: c.role };

      const at = index.get(key);
      if (at === undefined) {
        index.set(key, out.length);
        out.push({
          id: va.id,
          slug: va.slug,
          name: va.name,
          poster: va.poster,
          language: va.language,
          url: va.url,
          characters: [charEntry],
        });
        continue;
      }

      const existing = out[at];
      const already = existing.characters.some(
        (x) => (x.id != null ? x.id === c.id : x.name === c.name),
      );
      if (!already) {
        out[at] = { ...existing, characters: [...existing.characters, charEntry] };
      }
    }
  }

  return out;
}

function collectVas(c: CharacterModel): VoiceActorModel[] {
  const seen = new Set<string>();
  const vas: VoiceActorModel[] = [];
  const add = (va: VoiceActorModel | null | undefined) => {
    if (!va) return;
    const key = va.id != null ? `id:${va.id}` : `name:${va.name ?? ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    vas.push(va);
  };
  add(c.voiceActor);
  for (const va of c.voiceActors ?? []) add(va);
  return vas;
}
