import type { Entity } from './room';
import type { ModeTraits } from './mode-traits';

/**
 * The movements a character has by itself (docs/238 § 6): its walk, its gestures, its rest. `entity.moves` names
 * the animation of the level played in place of one of them, wherever the character does it; a mode may have its own.
 */
export const movesIn = (entity: Pick<Entity, 'moves'>, traits: Pick<ModeTraits, 'moves'> | undefined): Readonly<Record<string, string>> | undefined => (traits?.moves ? { ...entity.moves, ...traits.moves } : entity.moves);
export const hasMoves = (entity: Pick<Entity, 'moves' | 'modeTraits' | 'variants' | 'life'>) => entity.moves !== undefined || entity.variants !== undefined || entity.life?.plays !== undefined || Object.values(entity.modeTraits ?? {}).some(({ moves, life }) => moves ?? life?.plays);
/** Every animation that stands for one of its movements, whatever its mode. */
export const standIns = ({ moves, variants, modeTraits }: Pick<Entity, 'moves' | 'modeTraits' | 'variants'>): ReadonlySet<string> => new Set([
  ...[moves, ...Object.values(modeTraits ?? {}).map(traits => traits.moves)].flatMap(of => Object.values(of ?? {})), ...Object.values(variants ?? {}).flat(),
]);
/** Its look and its rest in a mode: what it has of its own there, over what it has everywhere (`character-life.ts`). */
export const lifeIn = (entity: Pick<Entity, 'life'>, traits: Pick<ModeTraits, 'life'> | undefined) => (traits?.life ? { ...entity.life, ...traits.life } : entity.life);
/** Between two of its little movements when nothing says how long (s). */
export const EVERY = 8;
/** On its way, and standing still: every character that travels. */
export const GOES = 'goes', RESTS = 'rests';

type Moves = Readonly<Record<string, string>>;
interface Plays { readonly plays?: readonly string[] | undefined }
interface Mover { readonly moves?: Moves | undefined; readonly variants?: Readonly<Record<string, readonly string[]>> | undefined; readonly life?: Plays | undefined; readonly modeTraits?: Readonly<Record<string, { readonly moves?: Moves | undefined; readonly life?: Plays | undefined }>> | undefined }
/** An animation taken away (`next` undefined) or renamed: the movements it stood for follow, in every mode. */
export function remapMoves<E extends object>(entity: E, clip: string, next: string | undefined): E {
  const { variants, modeTraits } = entity as Mover;
  const swapped = (list: readonly string[]) => list.flatMap(played => (played !== clip ? [played] : next === undefined ? [] : [next]));
  /** Only what is left of a record or of a list: nothing is no field at all. */
  const put = <T extends object, K extends keyof T>(item: T, key: K, value: T[K] & object): T => {
    if (Object.keys(value).length) return { ...item, [key]: value };
    const { [key]: _gone, ...rest } = item;
    void _gone;
    return rest as T;
  };
  const swap = <T extends Pick<Mover, 'moves' | 'life'>>(item: T): T => {
    let done = item;
    if (Object.values(item.moves ?? {}).includes(clip)) done = put(done, 'moves', Object.fromEntries(Object.entries(item.moves!).flatMap(([move, played]) => swapped([played]).map(name => [move, name]))));
    if (item.life?.plays?.includes(clip)) done = put(done, 'life', put(item.life, 'plays', swapped(item.life.plays)));
    return done;
  };
  let done = swap(entity as Mover);
  if (Object.values(variants ?? {}).some(list => list.includes(clip))) done = put(done, 'variants', Object.fromEntries(Object.entries(variants!).map(([move, list]) => [move, swapped(list)] as const).filter(([, list]) => list.length)));
  const traits = Object.entries(modeTraits ?? {}).map(([mode, own]) => [mode, swap(own)] as const);
  // A mode left with nothing of its own is no entry at all.
  if (traits.some(([mode, own]) => own !== modeTraits![mode])) done = put(done, 'modeTraits', Object.fromEntries(traits.filter(([, own]) => Object.keys(own).length)));
  return done as E;
}
