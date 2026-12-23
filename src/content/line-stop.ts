import { leadOfBelt } from './belt-lead';
import { supplied, withSupply } from './fitting-supply';
import { productionLines } from './production-line';
import type { Entity, Room } from './room';

/**
 * « + Arrêt de la ligne » (lot USINE-3, docs/172): a red button on a machine, that R-01 presses to
 * stop its whole line and presses again to start it. It is a switch, on when the level opens, wired
 * to « marche » of each belt, arrival, machine and arm, all read in « Orchestrer ». What commanded
 * them still does: both are asked for. Pure.
 */

const COMMANDED: readonly string[] = ['conveyor', 'part-source', 'part-station', 'part-arm'];
const SIZE = [0.16, 0.2, 0.12] as const;
const round = (value: number) => Math.round(value * 1e4) / 1e4;
/** How high it is over the foot of the machine (m): on its lower part, shut on all of them. */
const HIGH = 0.4;

/** A button on the front of a machine (+z as modelled), `along` its width, its own centre out of the box of the machine: R-01 aims at it. */
export function buttonOn(room: Pick<Room, 'entities'>, machine: Entity, size: readonly [number, number, number], along: number, button: { readonly id: string; readonly label: string; readonly model: string; readonly color: string; readonly mechanism: object }): Entity {
  const used = new Set(room.entities.map(entity => entity.id));
  let id = button.id.slice(0, 60);
  for (let k = 2, name = id; used.has(id); k++) id = `${name}-${k}`;
  const turn = (machine.yaw ?? 0) % 4;
  const out = machine.size[turn % 2 ? 0 : 2] / 2 + size[2] / 2;
  const [x, z] = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const)[turn]!;
  return {
    ...button, id, label: button.label.slice(0, 80), solid: false, parent: machine.id,
    position: [round(machine.position[0] + x * out + z * along), round(machine.position[1] - machine.size[1] / 2 + HIGH), round(machine.position[2] + z * out - x * along)],
    size: turn % 2 ? [size[2], size[1], size[0]] : [...size], ...(turn ? { yaw: turn } : {}),
  } as unknown as Entity;
}

/** What a button stops on the line of this machine: a belt led by another follows it already. */
export function lineMembers(room: Room, id: string): Entity[] {
  const line = productionLines(room).find(item => item.entities.has(id));
  return line ? room.entities.filter(entity => line.entities.has(entity.id) && COMMANDED.includes(entity.mechanism?.type ?? '') && !leadOfBelt(room, entity)) : [];
}

/** What commands « marche » of this object, if a wire does. */
const commandOf = (room: Pick<Room, 'links'>, id: string) => room.links.find(link => link.to === id && link.input === 'in')?.from;

/** The room with the button on the front of this machine; or why there is none. */
export function withLineStop(room: Room, id: string): { readonly room: Room; readonly stop: string; readonly wired: number } | string {
  const machine = room.entities.find(entity => entity.id === id);
  const members = lineMembers(room, id);
  if (!machine || !members.length) return 'Cette machine n’est pas encore sur une ligne : il lui faut une arrivée et un tapis.';
  // Several along a line are as good as one: only a second on the same machine says nothing.
  if (room.entities.some(entity => entity.parent === id && entity.mechanism?.type === 'switch' && members.every(item => supplied(room, item.id, entity.id)))) return 'Cette machine a déjà un arrêt de toute la ligne.';
  const button = buttonOn(room, machine, SIZE, 0, { id: `arret-ligne-${id}`, label: 'Arrêt de la ligne', model: 'emergency-stop', color: '#ff3424', mechanism: { type: 'switch', initial: true } });
  const stop = button.id;
  let now: Room = { ...room, entities: [...room.entities, button] };
  // Those that follow one command share one gate « ET » between it and the button.
  const gates = new Map<string, string>();
  for (const { id: member, label } of members) {
    const before = commandOf(now, member);
    const gate = before && gates.get(before);
    if (gate) { now = { ...now, links: now.links.map(link => (link.to === member && link.input === 'in' ? { ...link, from: gate } : link)) }; continue; }
    const next = withSupply(now, member, stop);
    if (typeof next === 'string') return `« ${label} » : ${next}`;
    now = next;
    const after = commandOf(now, member);
    if (before && after && after !== before) gates.set(before, after);
  }
  return { room: now, stop, wired: members.length };
}
