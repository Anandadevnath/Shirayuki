import type { CharacterModel, VoiceActorModel } from "../types";

export function dedupeCharacters(characters: CharacterModel[]): CharacterModel[] {
  const index = new Map<string, number>();
  const out: CharacterModel[] = [];

  for (const c of characters) {
    const key = c.id != null ? `id:${c.id}` : `name:${c.name ?? ""}`;
    const at = index.get(key);

    if (at === undefined) {
      index.set(key, out.length);
      out.push(c);
      continue;
    }

    const existing = out[at];
    if (!c.voiceActor) continue;

    const vas: VoiceActorModel[] = existing.voiceActors
      ? [...existing.voiceActors]
      : existing.voiceActor
        ? [existing.voiceActor]
        : [];
    if (!vas.some((v) => vaKey(v) === vaKey(c.voiceActor!))) {
      vas.push(c.voiceActor);
    }
    out[at] = { ...existing, voiceActors: vas };
  }

  return out;
}

function vaKey(va: VoiceActorModel): string {
  if (va.id != null) return `id:${va.id}`;
  return `name:${va.name ?? ""}`;
}
