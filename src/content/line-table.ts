import { withSupply } from './fitting-supply';
import { clearance } from './post-place';
import type { Entity, Room } from './room';
import { CYCLE_MACHINES, type CycleMachine } from './tables/kinds';
import { MACHINE_CYCLES } from './tables/machine-cycles';

/**
 * « + Table Grafcet » (lot TABLES-2, docs/194): a puzzle table in front of a machine, that asks for
 * the cycle of this very machine. Right, it starts it: an ordinary wire to « marche », with what
 * commanded it already, read and changed in « Orchestrer ». Pure.
 */

type V3 = [number, number, number];
const SIZE: V3 = [0.8, 0.5, 0.56];
/** From the front of the machine to the table, the best first; the room its player needs before it (m). */
const FAR = [0.45, 0.8, 1.2, 0.2], PLAYER = 0.7;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The cycle a table can ask of this machine, if it has one. */
export const cycleOf = ({ model, mechanism }: Pick<Entity, 'model' | 'mechanism'>): CycleMachine | undefined =>
  (mechanism?.type === 'part-station' || mechanism?.type === 'part-source' ? CYCLE_MACHINES.find(key => key === model) : undefined);
/** The table placed with this machine. */
export const tableOfMachine = (room: Pick<Room, 'entities'>, id: string) => room.entities.find(({ parent, mechanism }) => parent === id && mechanism?.type === 'terminal' && mechanism.table)?.id;

/** The room where a Grafcet table starts this machine; or why not. */
export function withCycleTable(room: Room, id: string, level = 1): { readonly room: Room; readonly table: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  const cycle = machine && cycleOf(machine);
  if (!machine || !cycle) return 'Le cycle de cette machine n’a pas de Grafcet.';
  if (tableOfMachine(room, id)) return 'Cette machine a déjà sa table Grafcet.';
  const around = clearance(room, machine);
  if (!around) return 'Cette machine n’a pas de sol sous elle : posez la table à la main.';
  const { ground, meets, level: flat } = around;
  const used = new Set(room.entities.map(entity => entity.id));
  let table = `grafcet-${id}`.slice(0, 60);
  for (let k = 2, name = table; used.has(table); k++) table = `${name}-${k}`;
  // Its front is +z as modelled, turned with it; the table looks the same way: one plays facing the machine.
  const turn = (machine.yaw ?? 0) % 4, across = turn % 2;
  const [x, z] = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const)[turn]!;
  const deep = machine.size[across ? 0 : 2] / 2, wide = machine.size[across ? 2 : 0] / 2;
  /** The box from `from` to `to` in front of the machine, `half` wide each side of `along`. */
  const box = (from: number, to: number, along: number, half: number): [V3, V3] => {
    const xs = [x * from + z * (along - half), x * to + z * (along + half)], zs = [z * from - x * (along - half), z * to - x * (along + half)];
    const [px, , pz] = machine.position;
    return [[px + Math.min(...xs), ground + 0.03, pz + Math.min(...zs)], [px + Math.max(...xs), ground + 1, pz + Math.max(...zs)]];
  };
  // Beside its front first, which stays free for its panel and its buttons.
  for (const far of FAR) for (const along of [wide, -wide, 0]) {
    const from = deep + far, middle = from + SIZE[2] / 2, stand = from + SIZE[2] + PLAYER / 2;
    const place = (out: number): [number, number] => [machine.position[0] + x * out + z * along, machine.position[2] + z * out - x * along];
    if (meets(...box(from, from + SIZE[2] + PLAYER, along, SIZE[0] / 2 + 0.05))) continue;
    // Nothing between them, such as a wall.
    if (meets(...box(deep, from, along, 0.05), id)) continue;
    if (!flat(...place(middle)) || !flat(...place(stand))) continue;
    const [px, pz] = place(middle);
    const entity = {
      id: table, label: `Table Grafcet · ${machine.label}`.slice(0, 80), model: 'logic-table', color: '#4a6472', solid: true, parent: id,
      position: [round(px), round(ground + SIZE[1] / 2), round(pz)], size: across ? [SIZE[2], SIZE[1], SIZE[0]] : [...SIZE], ...(turn ? { yaw: turn } : {}),
      mechanism: { type: 'terminal', prompt: `Écrire le cycle ${MACHINE_CYCLES[cycle].of}`, answers: ['table'], table: { kind: 'grafcet', level, seed: 1, cycle } },
    } as unknown as Entity;
    const wired = withSupply({ ...room, entities: [...room.entities, entity] }, id, table);
    return typeof wired === 'string' ? wired : { room: wired, table };
  }
  return 'Pas de place libre pour une table devant cette machine : dégagez son avant.';
}
