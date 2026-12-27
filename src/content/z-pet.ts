import type { Entity, Mechanism } from './room';

/**
 * The Z-PET (lot Z-PET-1, docs/199, ADR 0271): a small animated toy that greets R-01, answers E,
 * chats and falls asleep when left alone. Everything it does is told to the reactions, and a
 * reaction may ask any of its gestures.
 */
export type ZPetMechanism = Extract<Mechanism, { type: 'z-pet' }>;
export const zPetEvents = ['wakes', 'sees', 'pressed', 'annoyed', 'leaves', 'sleeps'] as const;
export type ZPetEvent = (typeof zPetEvents)[number];
export const zPetEventWords: Readonly<Record<ZPetEvent, string>> = {
  wakes: 'se réveille', sees: 'voit R-01 arriver', pressed: 'est touché (E)', annoyed: 'est touché trop souvent', leaves: 'voit R-01 partir', sleeps: 's’endort',
};
export const zPetOrders = ['sleep', 'wake'] as const;
export const zPetOrderWords = { sleep: 'Endormir jusqu’à nouvel ordre', wake: 'Réveiller' } as const satisfies Record<(typeof zPetOrders)[number], string>;

/** Alone this long, it falls asleep (s). */
export const Z_PET_ALONE = 30;
/** Between two things it says by itself (s), and two greetings or goodbyes. */
export const Z_PET_CHAT = 20, Z_PET_MET = 25;
/** Touched this many times in this long (s), it has had enough. */
export const Z_PET_PATIENCE = [4, 8] as const;

export const isZPet = (entity: Pick<Entity, 'mechanism'>): entity is Entity & { mechanism: ZPetMechanism } => entity.mechanism?.type === 'z-pet';

/** The gestures it has; what each one is, in `z-pet-gestures.ts`, comes with the first level that has a Z-PET. */
export const zPetGestures = ['hello', 'curious', 'joy', 'chat', 'tired', 'surprise', 'no', 'laugh', 'call', 'worry', 'ears', 'look', 'wink', 'dance', 'sleep'] as const;
export type ZPetGesture = (typeof zPetGestures)[number];
