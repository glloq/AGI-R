import { lineOfPiece } from './conveyor-line';
import { stopperOf } from './line-stopper';
import type { Entity, Mechanism, Room } from './room';

/**
 * « + Arrivée en hauteur » (lot USINE-3, docs/177): the belt before a machine climbs, and the pieces
 * fall from its end: into the machine when it is open on top (a grinder), else on the belt just
 * before it. The belt of the machine keeps its id, its wires and what is after it; the three pieces
 * of the climb follow it (`lead`). One click makes it, the same one takes it off. Pure.
 */

type V3 = [number, number, number];
type Belt = Entity & { readonly mechanism: Extract<Mechanism, { type: 'conveyor' }> };
const isBelt = (entity: Entity): entity is Belt => entity.mechanism?.type === 'conveyor';
/** The machines drawn with a mouth on top. */
const OPEN: readonly string[] = ['part-grinder'];
/** How high it goes over a belt, or over the mouth of a machine; how steep it is (the most a belt may be); the flat ends of the climb (m). */
const OVER = { belt: 0.9, mouth: 0.1 } as const;
const STEEP = 0.6;
const FLAT = { low: 0.3, high: 0.3 } as const;
/** Where the pieces fall: before the middle of a mouth, before the machine and what stands before it; how far the belt under it starts sooner (m). */
const SHORT = { mouth: 0.25, before: 0.4, under: 0.35 } as const;
const BED = 0.1;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

const partId = (id: string, k: number) => `chute-${id}`.slice(0, 58) + `-${k}`;
/** The last piece of the climb before a machine: what says it has one. */
export const dropOf = (room: Pick<Room, 'entities'>, id: string) => room.entities.find(entity => entity.id === partId(id, 3))?.id;

const along = (entity: Entity, axis: 0 | 2, from: number, to: number): Entity => {
  const position = [...entity.position] as V3, size = [...entity.size] as V3;
  position[axis] = round((from + to) / 2);
  size[axis] = round(Math.abs(to - from));
  return { ...entity, position, size };
};

/** The room where the pieces come to this machine from above; or why not. */
export function withDrop(room: Room, id: string): Room | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (machine?.mechanism?.type !== 'part-station' || machine.mechanism.passage === 'wrap') return 'Cette machine ne prend pas de pièce sur un tapis.';
  if (dropOf(room, id)) return 'Cette machine a déjà son arrivée en hauteur.';
  const belt = room.entities.filter(isBelt).find(item => item.shape !== 'ramp' && item.shape !== 'curve' && ([0, 2] as const).every(k => Math.abs(machine.position[k] - item.position[k]) <= item.size[k] / 2)
    && Math.abs(item.position[1] - machine.position[1]) <= machine.size[1] / 2);
  if (!belt) return 'Aucun tapis plat ne passe dans cette machine : posez-le d’abord.';
  if (lineOfPiece(room, belt)) return 'Ce tapis est tracé par points : faites monter ses points avec l’outil Convoyeurs, et arrêtez-le au-dessus d’un second tapis.';
  const axis = belt.mechanism.axis === 'x' ? 0 : 2, across = axis ? 0 : 2;
  const goes = belt.mechanism.speed < 0 ? -1 : 1;
  /** How far an object is before the middle of the machine, its two edges. */
  const before = ({ position, size }: Entity) => { const at = (machine.position[axis] - position[axis]) * goes; return [at - size[axis] / 2, at + size[axis] / 2] as const; };
  const open = OPEN.includes(machine.model ?? '');
  if (open && machine.mechanism.passage === 'top') return 'Cette machine reçoit déjà ses pièces par le dessus.';
  const top = belt.position[1] + belt.size[1] / 2;
  const own = new Set([id, stopperOf(room, id)]);
  const line = room.entities.filter(entity => entity.id !== belt.id && entity.structure === undefined && Math.abs(entity.position[across] - belt.position[across]) < (entity.size[across] + belt.size[across]) / 2
    && entity.position[1] + entity.size[1] / 2 > top + 0.02 && entity.position[1] - entity.size[1] / 2 < (open ? machine.position[1] + machine.size[1] / 2 : top + OVER.belt) + 0.3 && !entity.backstage);
  const stopper = line.find(entity => entity.id !== id && own.has(entity.id));
  if (open && stopper) return 'Retirez d’abord son vérin stoppeur : la trémie ne prend déjà qu’une pièce à la fois.';
  // Its own sensor stays before it.
  const near = line.filter(entity => entity.mechanism?.type === 'zone' && before(entity)[0] >= 0 && before(entity)[1] < machine.size[axis] / 2 + 0.3);
  const fall = open ? SHORT.mouth : Math.max(...[machine, ...(stopper ? [stopper] : []), ...near].map(entity => before(entity)[1])) + SHORT.before;
  const high = open ? machine.position[1] + machine.size[1] / 2 + OVER.mouth : top + OVER.belt;
  const start = before(belt)[1];
  const run = (high - top) / STEEP;
  const edge = open ? machine.size[axis] / 2 : fall;
  const crest = edge + FLAT.high, foot = crest + run;
  // What stands before it: the climb starts after the last of them.
  const last = Math.min(start - FLAT.low, ...line.filter(entity => !own.has(entity.id) && !near.includes(entity) && before(entity)[1] > (open ? machine.size[axis] / 2 : fall) + 0.01).map(entity => before(entity)[0] - 0.05));
  if (last < foot) return `Il manque ${(Math.ceil((foot - last) * 10) / 10).toFixed(1).replace('.', ',')} m de tapis libre avant la machine : éloignez ce qui la précède.`;
  const at = (distance: number) => round(machine.position[axis] - goes * distance);
  const { fittings: _motor, soundCues: _cues, ...bare } = belt as Belt & { fittings?: unknown; soundCues?: unknown };
  void _motor; void _cues;
  const floor = belt.position[1] - belt.size[1] / 2 - (belt.mechanism.legs ?? 0);
  const piece = (k: number, label: string, from: number, to: number, low: number, up: number): Entity => {
    const tall = up > low ? round(up - low) : low === top ? belt.size[1] : BED;
    const base = along(bare as Entity, axis, at(from), at(to));
    const legs = round((up > low ? low : low - tall) - floor);
    const { legs: _legs, ...mechanism } = belt.mechanism;
    void _legs;
    const position = [...base.position] as V3, size = [...base.size] as V3;
    size[1] = tall;
    position[1] = round(up > low ? (low + up) / 2 : low - tall / 2);
    return { ...base, id: partId(id, k), label: `${label} · ${machine.label}`.slice(0, 80), position, size, soundGain: 0, mechanism: { ...mechanism, lead: belt.mechanism.lead ?? belt.id, ...(legs > 0.01 ? { legs } : {}) },
      ...(up > low ? { solid: false, shape: 'ramp', slope: `${goes > 0 ? '+' : '-'}${axis ? 'z' : 'x'}` } : {}) } as Entity;
  };
  const made = [
    piece(1, 'Tapis d’arrivée', start, foot, top, top), piece(2, 'Montée', foot, crest, top, high), piece(3, 'Tapis du haut', crest, fall, high, high),
  ];
  const used = new Set(room.entities.map(entity => entity.id));
  if (made.some(entity => used.has(entity.id))) return 'Cette machine a déjà son arrivée en hauteur.';
  // Under the end of the climb, the belt of the machine; under a mouth, it starts in the machine.
  const lower = along(belt, axis, at(open ? machine.size[axis] / 2 - 0.1 : fall + SHORT.under), at(before(belt)[0]));
  return { ...room, entities: [...room.entities.map(entity => (entity.id === belt.id ? lower : entity.id === id && open ? { ...machine, mechanism: { ...machine.mechanism, passage: 'top' } } as Entity : entity)), ...made] };
}

/** The room where the belt is flat again up to the machine. */
export function withoutDrop(room: Room, id: string): Room {
  const climb = [1, 2, 3].map(k => partId(id, k));
  const first = room.entities.find(entity => entity.id === climb[0]);
  const machine = room.entities.find(entity => entity.id === id);
  const lead = first && isBelt(first) ? first.mechanism.lead : undefined;
  const at = first?.mechanism?.type === 'conveyor' && first.mechanism.axis === 'z' ? 2 : 0, across = at ? 0 : 2;
  const goes = first && isBelt(first) && first.mechanism.speed < 0 ? -1 : 1;
  // The belt under the end of the climb: in line with it, at the height of its foot, nearest to it.
  const ends = first && first.position[at] + goes * first.size[at] / 2;
  const belt = first && room.entities.filter(isBelt).filter(item => !climb.includes(item.id) && item.shape !== 'ramp' && item.shape !== 'curve' && (item.id === lead || item.mechanism.lead === lead) && Math.abs(item.position[across] - first.position[across]) < 0.05
    && Math.abs(item.position[1] - first.position[1]) < 0.05 && (item.position[at] - ends!) * goes > 0).sort((a, b) => (a.position[at] - b.position[at]) * goes)[0];
  const entities = room.entities.filter(entity => !climb.includes(entity.id)).map(entity => {
    if (entity.id === belt?.id) return along(entity, at, first!.position[at] - goes * first!.size[at] / 2, entity.position[at] + goes * entity.size[at] / 2);
    if (entity.id === machine?.id && entity.mechanism?.type === 'part-station' && entity.mechanism.passage === 'top') { const mechanism = { ...entity.mechanism }; delete mechanism.passage; return { ...entity, mechanism }; }
    return entity;
  });
  return { ...room, entities, links: room.links.filter(link => !climb.includes(link.to) && !climb.includes(link.from)) };
}
