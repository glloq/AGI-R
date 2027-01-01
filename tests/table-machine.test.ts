import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { cycleOf, tableOfMachine, withCycleTable } from '../src/content/line-table';
import { withLineStop } from '../src/content/line-stop';
import { additionsOf, withoutAddition } from '../src/content/machine-additions';
import { DRILL, DRILL_TABLE } from './fixtures/maps/complexe-valides-accueil/63-table-machine';
import { UP } from '../src/content/maps/complexe/commun';
import { cubesRoom } from '../src/content/maps/cubes';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { grafcet, isAction } from '../src/content/tables/grafcet';
import { CYCLE_MACHINES, type CycleMachine } from '../src/content/tables/kinds';
import { MACHINE_CYCLES } from '../src/content/tables/machine-cycles';
import { models as pressModels } from '../src/rendering/kit/assets-decor-37';
import { models as lineModels } from '../src/rendering/kit/assets-decor-39';
import { REST, type Model } from '../src/rendering/kit/machine-rig';
import { useVerb } from '../src/runtime/action-spots';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';

/** The moving part of its 3D model behind each cylinder of a machine. */
const PARTS: Record<CycleMachine, readonly number[]> = { 'part-drill': [3, 1], 'dice-stamper': [2, 1], 'cube-press': [4, 2, 1], 'cube-molder': [2, 3], 'carton-packer': [1, 2] };
/** The movements a model plays, in order: a part leaves where it was first, or starts to come back from its furthest. */
function played(model: Model, parts: readonly number[]) {
  const steps = 400, out = Array.from({ length: Math.max(...parts) + 4 }, () => new Matrix4());
  const track = parts.map(() => [] as Float32Array[]);
  for (let k = 0; k <= steps; k++) {
    model.pose!({ ...REST, share: k / steps }, out);
    parts.forEach((part, at) => track[at]!.push(new Float32Array(out[part]!.elements)));
  }
  const apart = (a: Float32Array, b: Float32Array) => Math.hypot(...Array.from(a, (value, at) => value - b[at]!));
  return track.flatMap((poses, at) => {
    const gone = poses.map(pose => apart(pose, poses[0]!)), most = Math.max(...gone);
    expect(most, `pièce ${parts[at]}`).toBeGreaterThan(0.03);
    // Out: past the middle of its way for the first time; back: the moment it leaves its end for good.
    return [{ name: `${'ABC'[at]}+`, when: gone.findIndex(way => way > most / 2) }, { name: `${'ABC'[at]}-`, when: gone.reduce((last, way, k) => (way > most * 0.99 ? k : last), 0) }];
  }).sort((a, b) => a.when - b.when).map(({ name }) => name);
}

describe('a Grafcet table that asks for the cycle of a machine (TABLES-2)', () => {
  it('the movements asked are those the 3D machine plays', () => {
    const models = { ...pressModels, ...lineModels } as unknown as Record<string, Model>;
    for (const key of CYCLE_MACHINES) expect(played(models[key]!, PARTS[key]), key).toEqual(MACHINE_CYCLES[key].order);
  });

  it('the solution of every level is the cycle of the machine, with its names', () => {
    for (const key of CYCLE_MACHINES) for (let level = 0; level < 6; level++) for (const seed of [1, 42, 4127]) {
      const puzzle = grafcet.draw(level, seed, key), where = `${key} ${level} ${seed}`;
      expect(puzzle.moves, where).toEqual(MACHINE_CYCLES[key].order);
      expect(puzzle.machine?.names, where).toHaveLength(puzzle.cylinders);
      expect(grafcet.read(puzzle, puzzle.solution).won, where).toBe(true);
      expect(puzzle.tiles.filter(isAction).length, where).toBeGreaterThanOrEqual(puzzle.moves.length);
    }
    // Without a machine, the draws of before.
    expect(grafcet.draw(1, 1).machine).toBeUndefined();
  });
});

const floor = { id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true };
const lineRoom = (yaw = 0): Room => {
  const turned = yaw % 2 === 1, spot = (along: number, y: number) => turned ? [0, y, along] : [along, y, 0], box = (l: number, h: number, w: number) => turned ? [w, h, l] : [l, h, w];
  return roomSchema.parse({
    schemaVersion: cubesRoom().schemaVersion, id: 'essai', title: 'Essai', spawn: [0, 0, 6], links: [],
    entities: [floor,
      { id: 'tapis', label: 'Tapis', position: spot(0, 0.4), size: box(5, 0.2, 0.6), color: '#444444', solid: true, mechanism: { type: 'conveyor', axis: turned ? 'z' : 'x', speed: 0.6 } },
      { id: 'arrivee', label: 'Arrivée', model: 'part-chute', position: spot(-2, 2), size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cube', colors: ['#4cd9ff'], count: 4, every: 2, size: 0.24 } },
      { id: 'perceuse', label: 'Perceuse', model: 'part-drill', position: spot(0, 0.9), size: box(0.9, 1.8, 1.1), color: '#4f8f6b', solid: true, ...(yaw ? { yaw } : {}), mechanism: { type: 'part-station', seconds: 1 } }],
  });
};
const machineOf = (room: Room, id = 'perceuse') => room.entities.find(entity => entity.id === id)!;
const added = (room: Room, id = 'perceuse') => { const made = withCycleTable(room, id); if (typeof made === 'string') throw new Error(made); return made; };

describe('« + Table Grafcet » of a machine (TABLES-2)', () => {
  it('stands in front of it whichever way it is turned, wired to « marche », and goes in one click', () => {
    for (const yaw of [0, 1, 2, 3]) {
      const room = lineRoom(yaw), { room: made, table } = added(room);
      expect(roomSchema.safeParse(made).success).toBe(true);
      const { position, mechanism } = machineOf(made, table), front = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), yaw * Math.PI / 2);
      expect(position[0] * front.x + position[2] * front.z, `yaw ${yaw}`).toBeGreaterThan(0.55 + 0.4);
      expect(mechanism).toMatchObject({ type: 'terminal', prompt: 'Écrire le cycle de la perceuse', table: { kind: 'grafcet', cycle: 'part-drill' } });
      expect(made.links).toEqual([expect.objectContaining({ from: table, to: 'perceuse', input: 'in' })]);
      expect(withCycleTable(made, 'perceuse')).toMatch(/déjà/);
      expect(additionsOf(made, machineOf(made)).table).toBe(table);
      const off = withoutAddition(made, machineOf(made), 'table') as Room;
      expect(off.entities).toEqual(room.entities);
      expect(off.links).toEqual(room.links);
    }
  });

  it('with a button of the line already there, both are asked for; the table off, the button stays alone', () => {
    const stopped = withLineStop(lineRoom(), 'perceuse');
    if (typeof stopped === 'string') throw new Error(stopped);
    const { room: made, table } = added(stopped.room);
    expect(made.entities.filter(entity => entity.mechanism?.type === 'and')).toHaveLength(1);
    const world = new World(made);
    for (let k = 0; k < 20 * 30; k++) world.step(0, 0, 1 / 30);
    expect(world.parts!.parts.every(part => !part.marks && part.at[0] < 0.2)).toBe(true);
    const off = withoutAddition(made, machineOf(made), 'table') as Room;
    expect(off.entities.some(entity => entity.mechanism?.type === 'and' || entity.id === table)).toBe(false);
    expect(off.links.find(link => link.to === 'perceuse')?.from).toBe(stopped.stop);
  });

  it('only for the machines with a cycle, where there is room', () => {
    const cubes = cubesRoom();
    expect(cubes.entities.filter(entity => cycleOf(entity)).map(entity => entity.model).sort()).toEqual(['carton-packer', 'part-drill']);
    expect(withCycleTable(cubes, 'soudure')).toMatch(/pas de Grafcet/);
    const walled = lineRoom();
    const wall = { id: 'mur', label: 'Mur', position: [0, 1, 0.8], size: [20, 2, 0.1], color: '#888888', solid: true } as unknown as Entity;
    expect(withCycleTable({ ...walled, entities: [...walled.entities, wall] }, 'perceuse')).toMatch(/Pas de place/);
  });
});

describe('Complexe, la table Grafcet qui démarre une vraie perceuse (TABLES-2)', () => {
  it('joué : la perceuse attend, R-01 écrit son cycle à la table, les cubes sortent percés', () => {
    const world = new World(directAccueil()), table = world.room.entities.find(entity => entity.id === DRILL_TABLE)!;
    expect(tableOfMachine(world.room, DRILL)).toBe(DRILL_TABLE);
    settle(world, 15);
    expect(world.active(DRILL)).toBe(false);
    const drilled = () => world.parts!.parts.some(part => part.marks !== 0);
    expect(drilled()).toBe(false);
    world.player[1] = UP;
    at(world, table.position[0], table.position[2] + 0.62);
    settle(world);
    expect(world.player[1]).toBeCloseTo(UP, 1);
    expect(useVerb(world, table)).toBe('Monter');
    expect(world.affordance(DRILL_TABLE)).toMatchObject({ kind: 'answer', table: { kind: 'grafcet', cycle: 'part-drill' } });
    expect(world.submitAnswer(DRILL_TABLE, 'table')).toBe('accepted');
    settle(world, 8);
    expect(drilled()).toBe(true);
  });
});
