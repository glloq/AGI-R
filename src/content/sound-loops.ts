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
