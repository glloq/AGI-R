import type { Entity, Room } from './room';

/** What of a character is its own in one of its modes (docs/238 § 4): the rest is as in the others. */
export type ModeTraits = NonNullable<Entity['modeTraits']>[string];
/** The mode a character is in now, by the signal of its memory (the number of the step, 1 to N). */
export function modeNow({ memories }: Pick<Room, 'memories'>, { modes }: Pick<Entity, 'modes'>, signal: unknown): string | undefined {
  const memory = memories?.find(item => item.id === modes);
  return memory?.kind === 'steps' ? memory.values[Number(signal) - 1] : undefined;
}
/** Its weak points and how many shots it takes, in this mode (docs/238 § 7). */
export const armorIn = (entity: Pick<Entity, 'armor' | 'modeTraits'>, mode: string | undefined) => (mode === undefined ? undefined : entity.modeTraits?.[mode]?.armor) ?? entity.armor;
/** How far the joints of a character go, in this mode (undefined: in every mode). */
export function limitsIn(entity: Pick<Entity, 'limits' | 'modeTraits'>, mode: string | undefined) {
  const own = mode === undefined ? undefined : entity.modeTraits?.[mode]?.limits;
  return own ? { ...entity.limits, ...own } : entity.limits;
}
