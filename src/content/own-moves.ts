import type { Entity } from './room';
import type { ModeTraits } from './mode-traits';

/**
 * The movements a character has by itself (docs/238 § 6): its walk, its gestures, its rest. `entity.moves` names
 * the animation of the level played in place of one of them, wherever the character does it; a mode may have its own.
 */
export const movesIn = (entity: Pick<Entity, 'moves'>, traits: Pick<ModeTraits, 'moves'> | undefined): Readonly<Record<string, string>> | undefined => (traits?.moves ? { ...entity.moves, ...traits.moves } : entity.moves);
export const hasMoves = (entity: Pick<Entity, 'moves' | 'modeTraits'>) => entity.moves !== undefined || Object.values(entity.modeTraits ?? {}).some(({ moves }) => moves);
/** On its way, and standing still: every character that travels. */
export const GOES = 'goes', RESTS = 'rests';

type Moves = Readonly<Record<string, string>>;
interface Mover { readonly moves?: Moves | undefined; readonly modeTraits?: Readonly<Record<string, { readonly moves?: Moves | undefined }>> | undefined }
/** An animation taken away (`next` undefined) or renamed: the movements it stood for follow, in every mode. */
export function remapMoves<E extends object>(entity: E, clip: string, next: string | undefined): E {
  const { moves, modeTraits } = entity as Mover;
  const named = (of: Moves | undefined) => of !== undefined && Object.values(of).includes(clip);
  const swap = <T extends Mover>(item: T): T => {
    if (!named(item.moves)) return item;
    const kept = Object.entries(item.moves!).flatMap(([move, played]) => (played !== clip ? [[move, played]] : next === undefined ? [] : [[move, next]]));
    const { moves: _old, ...rest } = item;
    void _old;
    return (kept.length ? { ...rest, moves: Object.fromEntries(kept) } : rest) as T;
  };
  if (!named(moves) && !Object.values(modeTraits ?? {}).some(traits => named(traits.moves))) return entity;
  const done = swap(entity as Mover);
  if (!modeTraits) return done as E;
  // A mode left with nothing of its own is no entry at all.
  const traits = Object.entries(modeTraits).map(([mode, own]) => [mode, swap(own)] as const).filter(([, own]) => Object.keys(own).length);
  const { modeTraits: _traits, ...rest } = done;
  void _traits;
  return (traits.length ? { ...rest, modeTraits: Object.fromEntries(traits) } : rest) as E;
}
