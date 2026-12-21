/**
 * Continuous sounds of an object (SO-U6, docs/87): a machine that hums, a vent that blows, water
 * that runs. Synthesised in the game (filtered noise, sometimes a low tone), nothing downloaded; heard
 * as long as R-01 is within the object's reach, through walls muffled, like any other sound.
 */
// SONS-1 (notes 62 et 64 de greg) : la salle de serveurs (ventilateurs aigus, ronronnement) et le
// tapis roulant (vrombissement léger et frottement doux, sans coupure), joué d'office par un tapis sans son.
export const SOUND_LOOPS = ['ventilation', 'machine', 'eau', 'vent', 'bourdon', 'serveurs', 'tapis'] as const;
export type SoundLoopKind = (typeof SOUND_LOOPS)[number];

/** Loops sounding at once in the default profile (« PC modeste »); the player takes its level's (`content/audio-profiles.ts`, A1). */
export const MAX_LOOP_VOICES = 4;

type LoopHolder = { readonly soundLoop?: { readonly kind: SoundLoopKind } | undefined; readonly soundEvents?: { readonly run?: string | undefined } | undefined; readonly mechanism?: { readonly type: string } | undefined };

/**
 * The objects that sound in a loop in the game (SONS-CACHES, greg 2026-12-21): a background noise
 * of their own (SO-U6), a machine's run phase (A5), and every conveyor, which rubs softly while its
 * belt moves even without any sound set (SONS-1). The game and the atelier Sons read this one rule.
 */
export function playsLoop(entity: LoopHolder): boolean {
  return !!entity.soundLoop || !!(entity.mechanism && entity.soundEvents?.run) || entity.mechanism?.type === 'conveyor';
}

/** The synthesised loop it plays when it has no run phase of its own: its noise, else a conveyor's rub. */
export function loopKindOf(entity: LoopHolder): SoundLoopKind {
  return entity.soundLoop?.kind ?? (entity.mechanism?.type === 'conveyor' && !entity.soundEvents?.run ? 'tapis' : 'machine');
}
