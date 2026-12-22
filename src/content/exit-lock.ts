import type { Room } from './room';
import { commandedInputs } from './reactions';

/*
 * LIENS-14 (docs/140): an exit left unlocked lets R-01 out whatever commands it, so a button, a
 * reaction or a puzzle linked to it did nothing. The first command it gets locks it; the author may
 * untick « Verrouillée au départ » afterwards.
 */

type Logic = Pick<Room, 'entities' | 'links' | 'reactions'>;

function commandedObjects(room: Logic): Set<string> {
  const ids = new Set(room.links.map(link => link.to));
  for (const key of commandedInputs(room.reactions ?? []).keys()) ids.add(key.split('/')[0]!);
  return ids;
}

/** The room where each exit that an edit starts to command is locked. */
export function lockCommandedExits<R extends Logic>(before: Logic, after: R): R {
  const open = new Set(before.entities.filter(item => item.mechanism?.type === 'exit' && !item.mechanism.locked).map(item => item.id));
  if (!open.size) return after;
  const already = commandedObjects(before);
  const now = commandedObjects(after);
  const taken = [...open].filter(id => now.has(id) && !already.has(id));
  if (!taken.length) return after;
  return { ...after, entities: after.entities.map(item => (taken.includes(item.id) && item.mechanism?.type === 'exit' ? { ...item, mechanism: { ...item.mechanism, locked: true } } : item)) };
}

/** What an edit says of the exits it locked, or nothing. */
export function lockedExitsText(before: Pick<Room, 'entities'>, after: Pick<Room, 'entities'>): string | undefined {
  const locked = after.entities.filter(item => item.mechanism?.type === 'exit' && item.mechanism.locked
    && before.entities.some(other => other.id === item.id && other.mechanism?.type === 'exit' && !other.mechanism.locked));
  return locked.length ? `${locked.map(item => `« ${item.label} »`).join(', ')} est maintenant verrouillée au départ : elle attend ce qui la commande.` : undefined;
}
