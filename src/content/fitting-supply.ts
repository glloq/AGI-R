import type { Entity, Room } from './room';
import { ports } from './room';
import { deleteRule } from './wiring-edit';
import { ruleActions, ruleSources, writeRule } from './wiring-rules';

/**
 * « S'arrête quand on la coupe » (lot USINE-3, docs/172): a machine that works only while what one
 * of its points is plugged to is on. Nothing is hidden in the cable: it is the wire of any rule,
 * from the post, which R-01 can then switch off, to « marche » of the machine, read and changed in
 * « Orchestrer ». With another command already there, both are asked for. Pure.
 */

/** Whether this object can cut what is plugged to it: a post, which takes a switch, or what has a state already. */
export const cuts = ({ model, mechanism }: Pick<Entity, 'model' | 'mechanism'>) => (mechanism ? ports[mechanism.type].output === 'boolean' : model === 'utility-post');

type Wires = Pick<Room, 'entities' | 'links'>;
/** The wire of `post` on the way to « marche » of the machine: straight to it, or through gates « ET », each of which can stop it. */
function supplyWire(room: Wires, machine: string, post: string) {
  type Link = Room['links'][number];
  const seen = new Set<string>();
  const follow = (last: Link | undefined): { readonly last: Link; readonly gate?: Room['entities'][number] } | undefined => {
    if (!last || last.from === post) return last && { last };
    const gate = room.entities.find(entity => entity.id === last.from);
    if (gate?.mechanism?.type !== 'and' || seen.has(gate.id)) return undefined;
    seen.add(gate.id);
    const into = room.links.filter(link => link.to === gate.id);
    if (into.some(link => link.from === post)) return { last, gate };
    for (const link of into) { const found = follow(link); if (found) return found; }
    return undefined;
  };
  return follow(room.links.find(link => link.to === machine && link.input === 'in'));
}

/** Whether the machine stops when `post` is off. */
export const supplied = (room: Wires, machine: string, post: string) => supplyWire(room, machine, post) !== undefined;

/** The room where the machine works only while `post` is on; or why not. */
export function withSupply(room: Room, machine: string, post: string): Room | string {
  if (supplied(room, machine, post)) return room;
  const from = room.entities.find(entity => entity.id === post);
  if (!from || !cuts(from)) return 'Cet objet ne peut pas couper ce qui y est branché.';
  // A post becomes a switch, on when the level opens.
  const ready: Room = from.mechanism ? room : { ...room, entities: room.entities.map(entity => (entity.id === post ? { ...entity, mechanism: { type: 'switch', initial: true } } as Entity : entity)) };
  const source = ruleSources(ready).find(item => item.entity === post);
  const action = source && ruleActions(ready, source).find(item => item.key === `${machine}/in`);
  if (!source || !action) return 'Cette machine ne peut pas suivre cet objet.';
  const made = writeRule(ready, { conditions: [{ source }], steps: [{ action, mode: 'and' }] });
  return 'refusal' in made ? made.refusal : made.room;
}

/** The room where the machine no longer follows `post`: what else commands it still does. */
export function withoutSupply(room: Room, machine: string, post: string): Room | string {
  const wire = supplyWire(room, machine, post);
  if (!wire) return room;
  if (!wire.gate) {
    const cut = deleteRule(room, wire.last);
    return 'refusal' in cut ? cut.refusal : cut.room;
  }
  const { id } = wire.gate;
  const kept = room.links.filter(link => link.to === id && link.from !== post);
  if (kept.length !== 1 || room.links.some(link => link.from === id && link !== wire.last)) return 'Cette porte logique sert aussi ailleurs : retirez-en la borne dans « Orchestrer ».';
  return {
    ...room, entities: room.entities.filter(entity => entity.id !== id),
    links: room.links.filter(link => link.to !== id).map(link => (link === wire.last ? { ...link, from: kept[0]!.from } : link)),
  };
}
