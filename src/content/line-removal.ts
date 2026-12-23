import type { Entity, Room } from './room';

/**
 * What an object leaves behind it on a production line once it is deleted (lot USINE-3, docs/172): a
 * mat, a stop button or a post commands « marche » of machines through blocks written for it. Left
 * alone, its gate « ET » would wait for it for good and hold the line. Those blocks go with it, and
 * what else commanded the machine still does. Only blocks kept backstage, that serve a line. Pure.
 */

const COMMANDED: readonly string[] = ['conveyor', 'part-source', 'part-station', 'part-arm'];
const BLOCKS: readonly string[] = ['and', 'or', 'not', 'compare', 'count'];

/** The room with the wires of a line joined again, and the objects to take off: those asked, and their blocks. */
export function lineWithout(room: Room, ids: ReadonlySet<string>): { readonly room: Room; readonly ids: ReadonlySet<string> } {
  if (!room.links.some(link => ids.has(link.from))) return { room, ids };
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const block = (entity: Entity | undefined) => !!entity?.backstage && BLOCKS.includes(entity.mechanism?.type ?? '');
  let links = room.links;
  /** Whether all that a block commands, through others, is « marche » of a part of a line. */
  const serves = (id: string, seen: ReadonlySet<string> = new Set()): boolean => {
    const out = links.filter(link => link.from === id);
    return !seen.has(id) && out.length > 0 && out.every(({ to, input = 'in' }) => {
      const target = byId.get(to);
      return block(target) ? serves(to, new Set([...seen, id])) : input === 'in' && COMMANDED.includes(target?.mechanism?.type ?? '');
    });
  };
  const gone = new Set(ids);
  const blocks = room.entities.filter(entity => block(entity) && serves(entity.id));
  for (let changed = true; changed;) {
    changed = false;
    for (const { id, mechanism } of blocks) {
      if (gone.has(id)) continue;
      const into = links.filter(link => link.to === id);
      const lost = into.filter(link => gone.has(link.from));
      const left = into.filter(link => !gone.has(link.from));
      if (!lost.length) continue;
      const gate = mechanism!.type === 'and' || mechanism!.type === 'or';
      // A gate with two commands left still has its work; a count goes with what puts it back to zero.
      if (gate ? left.length > 1 : mechanism!.type === 'count' && !lost.some(link => link.input === 'reset')) continue;
      if (gate && left.length) links = links.map(link => (link.from === id ? { ...link, from: left[0]!.from } : link));
      gone.add(id);
      changed = true;
    }
  }
  return gone.size === ids.size ? { room, ids } : { room: { ...room, links }, ids: gone };
}
