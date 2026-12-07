import { describe, expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { animatedRoom, prop, TICK, toggle } from './animation-helpers';

/**
 * Robustness of the reactions of « Automatiser » (docs/45, docs/46): rooms of random reactions —
 * triggers on switches, doors, memories, messages, clips and time; actions on doors, memories,
 * clips, mouvements, the robot and its gestures, waits, « Répéter » and « Si » — played under
 * random commands (switches pressed, clips started, the robot driven). After each step: nothing
 * throws, memories stay within their bounds, every place is finite; and the game saved through
 * JSON and restored goes on exactly like the original under the same commands.
 * Seeded: a failure names its seed and step, and replays the same.
 */

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const door = (id: string, position: [number, number, number]) =>
  ({ id, label: id, position, size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const COUNTER_MAX = 5;

function randomRoom(next: () => number): Room {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!;
  const amount = (min: number, max: number) => Math.round((min + next() * (max - min)) * 100) / 100;
  const maybe = <T extends object>(chance: number, value: () => T): T | object => (next() < chance ? value() : {});
  const ids = Array.from({ length: 2 + Math.floor(next() * 5) }, (_, k) => `r${k}`);
  const term = () => pick([
    () => ({ entity: pick(['s1', 's2', 'd1']), is: next() < 0.5 }),
    () => ({ memory: 'f', is: next() < 0.5 }),
    () => ({ memory: 'n', compare: pick(['equal', 'at-least', 'at-most']), value: Math.floor(next() * COUNTER_MAX) }),
    () => ({ memory: 'st', step: pick(['a', 'b', 'c']) }),
    () => ({ clip: pick(['c0', 'c1']), is: pick(['running', 'done', 'idle']) }),
  ])();
  const condition = () => ({ mode: pick(['all', 'any']), terms: Array.from({ length: 1 + Math.floor(next() * 2) }, term) });
  const simple = (): Record<string, unknown> => pick([
    () => ({ do: 'set', entity: pick(['d1', 'd2']), input: 'in', value: next() < 0.5 }),
    () => ({ do: 'toggle', entity: pick(['d1', 'd2']), input: 'in' }),
    () => ({ do: 'pulse', entity: 'd2', input: 'in' }),
    () => ({ do: 'wait', seconds: amount(0.05, 1.5) }),
    () => ({ do: 'wait-until', until: condition() }),
    () => ({ do: 'wait-clip', clip: pick(['c0', 'c1']) }),
    () => ({ do: pick(['play', 'stop', 'pause', 'resume', 'rewind']), clip: pick(['c0', 'c1']) }),
    () => ({ do: 'sound', cue: pick(['click', 'unlock', 'thud']) }),
    () => ({ do: 'say', text: 'Bonjour', seconds: amount(0.5, 2) }),
    () => ({ do: 'set-memory', ...pick([{ memory: 'f', value: next() < 0.5 }, { memory: 'n', value: Math.floor(next() * 8) - 1 }, { memory: 'st', value: pick(['a', 'b', 'c']) }]) }),
    () => ({ do: 'add-memory', memory: 'n', value: pick([-1, 1, 2]) }),
    // Memories weigh more: their bounds and their triggers are what chains reactions.
    () => ({ do: 'add-memory', memory: 'n', value: pick([1, 3]) }),
    () => ({ do: 'set-memory', memory: 'st', value: pick(['a', 'b', 'c']) }),
    () => ({ do: 'toggle-memory', memory: 'f' }),
    () => ({ do: 'send', message: 'm' }),
    () => ({ do: 'stop-reaction', ...maybe(0.5, () => ({ reaction: pick(ids) })) }),
    () => ({ do: 'animate', entity: 'crate', tracks: [{ property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: amount(0.2, 1.5), v: [amount(-1, 1), amount(0, 0.6), amount(-1, 1)] }] }] }),
    () => ({ do: 'robot', action: pick([
      { do: 'gesture', gesture: 'nod' }, { do: 'react', mood: 'yes' }, { do: 'look', yaw: amount(-60, 60), pitch: 0 },
      { do: 'lamp', on: next() < 0.5 }, { do: 'goto', to: [amount(-2, 2), amount(-2, 2)], timeout: amount(0.5, 2) }, { do: 'head', direction: 'up' },
    ]) }),
  ])();
  const steps = (depth: number): Record<string, unknown>[] => Array.from({ length: 1 + Math.floor(next() * 3) }, () => {
    const roll = next();
    const step = depth < 2 && roll < 0.12
      ? { do: 'repeat', times: next() < 0.1 ? 'forever' : 1 + Math.floor(next() * 3), steps: [...steps(depth + 1), { do: 'wait', seconds: amount(0.1, 0.5) }] }
      : depth < 2 && roll < 0.22 ? { do: 'if', if: condition(), then: steps(depth + 1), ...maybe(0.5, () => ({ else: steps(depth + 1) })) } : simple();
    return { ...step, ...maybe(0.2, () => ({ start: 'with' })), ...maybe(0.2, () => ({ delay: amount(0.05, 1) })) };
  });
  const trigger = () => pick([
    () => ({ on: 'activated', entity: pick(['s1', 's2']) }),
    () => ({ on: pick(['turns-on', 'turns-off']), entity: pick(['s1', 's2', 'd1']) }),
    () => ({ on: 'every', seconds: amount(0.5, 3) }),
    () => ({ on: 'level-starts' }),
    () => ({ on: 'memory-changes', memory: pick(['f', 'n', 'st']) }),
    () => ({ on: 'memory-reaches', memory: 'n', compare: 'at-least', value: 1 + Math.floor(next() * COUNTER_MAX) }),
    () => ({ on: 'memory-step', memory: 'st', step: pick(['a', 'b', 'c']) }),
    () => ({ on: pick(['clip-starts', 'clip-ends']), clip: pick(['c0', 'c1']) }),
    () => ({ on: 'message', message: 'm' }),
  ])();
  // The first two start from the world (a switch, the time): the others may chain on them.
  const first = [() => ({ on: 'activated', entity: pick(['s1', 's2']) }), () => ({ on: 'every', seconds: amount(0.5, 2) })];
  const reactions = ids.map((id, index) => ({
    id, label: id, when: index < first.length ? [first[index]!()] : Array.from({ length: 1 + Math.floor(next() * 2) }, trigger), do: steps(0),
    ...maybe(0.3, () => ({ if: condition() })),
    ...maybe(0.5, () => ({ rerun: pick(['restart', 'queue']) })),
    ...maybe(0.15, () => ({ once: true })),
    ...maybe(0.1, () => ({ lock: 'move' })),
  }));
  const clip = (id: string, to: number[]) => ({ id, label: id, duration: 1, tracks: [{ id: `${id}-k`, type: 'keys', targets: ['box'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: to }] }] });
  return {
    ...animatedRoom({
      entities: [toggle('s1'), toggle('s2', [-3, 0.5, 3]), door('d1', [-3, 0.45, -3]), door('d2', [3, 0.45, -3]), prop('crate', [1, 0.2, 1], [0.4, 0.4, 0.4], true), prop('box', [-1, 0.2, 2], [0.4, 0.4, 0.4], true)],
      animations: { clips: [clip('c0', [0.5, 0, 0]), clip('c1', [0, 0.4, 0])], gestures: [{ id: 'nod', label: 'Hoche', keys: [{ t: 0 }, { t: 0.4, headPitch: -20 }, { t: 0.8 }] }] },
    }),
    memories: [{ id: 'f', label: 'F', kind: 'flag' }, { id: 'n', label: 'N', kind: 'counter', max: COUNTER_MAX }, { id: 'st', label: 'St', kind: 'steps', values: ['a', 'b', 'c'] }],
    reactions,
  } as unknown as Room;
}

function press(world: World, id: string) {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  world.apply({ type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
}

function command(next: () => number, worlds: readonly World[]) {
  const roll = next();
  const value = next();
  const throttle = Math.round((next() * 2 - 1) * 10) / 10;
  const steering = Math.round((next() * 2 - 1) * 10) / 10;
  for (const world of worlds) {
    if (roll < 0.08) press(world, value < 0.5 ? 's1' : 's2');
    else if (roll < 0.1) world.animation!.play(value < 0.5 ? 'c0' : 'c1');
    world.drive(roll < 0.5 ? throttle : 0, roll < 0.5 ? steering : 0, TICK);
  }
}

function check(world: World, where: string) {
  const n = world.signalValue('n');
  expect(typeof n === 'number' && n >= 0 && n <= COUNTER_MAX, `${where} : compteur dans ses bornes (${String(n)})`).toBe(true);
  const st = world.signalValue('st');
  expect(typeof st === 'number' && st >= 1 && st <= 3, `${where} : étape dans la liste (${String(st)})`).toBe(true);
  for (const entity of world.room.entities) expect(world.position(entity).every(Number.isFinite), `${where} : place de « ${entity.id} »`).toBe(true);
  expect(world.player.every(Number.isFinite), `${where} : place du robot`).toBe(true);
}

/** A valid random room for `seed` (invalid draws are drawn again). */
function roomFor(next: () => number) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const parsed = roomSchema.safeParse(randomRoom(next));
    if (parsed.success) return parsed.data as Room;
  }
  return undefined;
}

describe('réactions : salles et commandes au hasard', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    test(`graine ${seed} : 600 pas ; sauvegardes relues à l’identique`, () => {
      const next = random(seed);
      const room = roomFor(next);
      expect(room, `graine ${seed} : aucune salle valide tirée`).toBeDefined();
      const world = new World(room!);
      for (let step = 0; step < 600; step++) {
        const where = `graine ${seed}, pas ${step}`;
        expect(() => command(next, [world]), where).not.toThrow();
        check(world, where);
        if (step % 150 === 75) {
          const saved = JSON.parse(JSON.stringify(world.snapshot()));
          const copy = World.restore(room!, saved);
          expect(copy, `${where} : sauvegarde refusée`).toBeDefined();
          const fork = random(seed * 1000 + step);
          for (let k = 0; k < 90; k++) command(fork, [world, copy!]);
          expect(JSON.stringify(copy!.snapshot()), `${where} : la partie relue diverge`).toBe(JSON.stringify(world.snapshot()));
        }
      }
    });
  }

  test('les salles tirées sont presque toutes valides (le test essaie vraiment ce qu’il prétend)', () => {
    const next = random(99);
    let valid = 0;
    for (let k = 0; k < 100; k++) if (roomSchema.safeParse(randomRoom(next)).success) valid++;
    expect(valid).toBeGreaterThan(80);
  });
});
