import { describe, expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, prop, TICK, toggle } from './animation-helpers';

/**
 * Robustness of the animation engine shared by the Player, the Studio and the Lab (docs/39):
 * rooms of random clips — moves, lights, events, waits on signals and on other clips,
 * sub-sequences, robot actions and gestures, exclusive groups, loops — driven by random commands
 * (play, stop, pause, seek, switches pressed, the robot driven). After each step:
 * - nothing throws;
 * - every play position is finite, within its clip; every entity stays at a finite place;
 * and from time to time, the game saved through JSON and restored goes on exactly like the
 * original under the same commands (the save, the replay, the reload of a level).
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

const PROPS = ['a', 'b', 'c'];
const LIGHTS = ['l1', 'l2'];
const SWITCHES = ['s1', 's2'];

/** A random room of 2 to 6 clips; the schema decides (invalid draws are drawn again). */
function randomRoom(next: () => number): Room {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!;
  const amount = (min: number, max: number) => Math.round((min + next() * (max - min)) * 100) / 100;
  const count = 2 + Math.floor(next() * 5);
  const ids = Array.from({ length: count }, (_, k) => `c${k}`);
  // A sub-sequence never carries robot actions (the schema's rule): clips with a robot track.
  const withRobot = new Set<number>();
  const clips = ids.map((id, index) => {
    const duration = amount(0.3, 3);
    const time = () => amount(0, duration);
    const others = ids.filter(other => other !== id);
    const tracks: unknown[] = [];
    const kinds = 1 + Math.floor(next() * 3);
    for (let k = 0; k < kinds; k++) {
      const kind = pick(['move', 'light', 'events', 'robot', 'sub', 'signal'] as const);
      const track = `t${k}`;
      if (kind === 'move') {
        const keys = [0, ...Array.from({ length: 1 + Math.floor(next() * 3) }, time)].sort((x, y) => x - y).filter((t, i, list) => i === 0 || t > list[i - 1]!);
        tracks.push({ id: track, type: 'keys', targets: [pick(PROPS)], property: 'motion.offset', keys: keys.map(t => ({ t, v: [amount(-1, 1), amount(0, 1), amount(-1, 1)], ...(next() < 0.3 ? { ease: pick(['linear', 'step', 'ease-in-out']) } : {}) })), ...(next() < 0.2 ? { blend: 'add' } : {}) });
      } else if (kind === 'light') {
        const keys = [0, ...Array.from({ length: 1 + Math.floor(next() * 3) }, time)].sort((x, y) => x - y).filter((t, i, list) => i === 0 || t > list[i - 1]!);
        tracks.push({ id: track, type: 'keys', targets: [pick(LIGHTS)], property: 'light.on', keys: keys.map(t => ({ t, v: next() < 0.5 })) });
      } else if (kind === 'events') {
        const events = Array.from({ length: 1 + Math.floor(next() * 3) }, () => {
          const t = time();
          switch (pick(['sound', 'clip', 'wait', 'wait-clip', 'react'] as const)) {
            case 'sound': return { t, do: 'sound', cue: pick(['click', 'unlock', 'thud']) };
            case 'clip': return others.length ? { t, do: pick(['play', 'stop', 'pause', 'resume', 'reset']), clip: pick(others) } : { t, do: 'sound', cue: 'click' };
            case 'wait': return { t, do: 'wait', signal: pick(SWITCHES), value: next() < 0.7, ...(next() < 0.7 ? { timeout: amount(0.1, 2), otherwise: pick(['continue', 'stop']) } : {}) };
            case 'wait-clip': return others.length ? { t, do: 'wait-clip', clip: pick(others), ...(next() < 0.8 ? { timeout: amount(0.1, 2), otherwise: pick(['continue', 'stop']) } : {}) } : { t, do: 'react', mood: 'yes' };
            default: return { t, do: 'react', mood: pick(['yes', 'no', 'surprise']) };
          }
        });
        tracks.push({ id: track, type: 'events', events });
      } else if (kind === 'robot') {
        // One robot track per clip.
        if (withRobot.has(index)) continue;
        withRobot.add(index);
        const actions = Array.from({ length: 1 + Math.floor(next() * 3) }, () => {
          const t = time();
          switch (pick(['react', 'gesture', 'look', 'lamp', 'goto', 'turn', 'head'] as const)) {
            case 'gesture': return { t, do: 'gesture', gesture: 'nod' };
            case 'look': return { t, do: 'look', yaw: amount(-90, 90), pitch: amount(-30, 30) };
            case 'lamp': return { t, do: 'lamp', on: next() < 0.5 };
            case 'goto': return { t, do: 'goto', to: [amount(-2, 2), amount(-2, 2)], timeout: amount(0.5, 3), otherwise: pick(['continue', 'stop']) };
            case 'turn': return { t, do: 'turn', heading: amount(-180, 180), timeout: amount(0.5, 2) };
            case 'head': return { t, do: 'head', direction: pick(['up', 'down']) };
            default: return { t, do: 'react', mood: pick(['yes', 'no']) };
          }
        }).sort((x, y) => x.t - y.t);
        tracks.push({ id: track, type: 'robot', actions });
      } else if (kind === 'sub') {
        // Only clips drawn before this one: no cycle of sub-sequences.
        const plain = ids.slice(0, index).filter((_, k) => !withRobot.has(k));
        if (plain.length) tracks.push({ id: track, type: 'sub', clip: pick(plain), at: time(), speed: amount(0.5, 2), repeat: 1 + Math.floor(next() * 2) });
      } else {
        const keys = [0, ...Array.from({ length: 1 + Math.floor(next() * 2) }, time)].sort((x, y) => x - y).filter((t, i, list) => i === 0 || t > list[i - 1]!);
        tracks.push({ id: track, type: 'signal', channel: `ch${index}-${k}`, kind: 'boolean', keys: keys.map(t => ({ t, v: next() < 0.5 })) });
      }
    }
    if (!tracks.length) tracks.push({ id: 'tl', type: 'keys', targets: [pick(LIGHTS)], property: 'light.on', keys: [{ t: 0, v: true }] });
    return {
      id, label: id, duration, tracks,
      ...(next() < 0.3 ? { delay: amount(0, 1) } : {}),
      ...(next() < 0.3 ? { speed: amount(0.5, 2) } : {}),
      ...(next() < 0.4 ? { loop: pick(['loop', 'ping-pong']), ...(next() < 0.6 ? { repeat: 1 + Math.floor(next() * 3) } : {}) } : {}),
      ...(next() < 0.3 ? { end: 'reset' } : {}),
      ...(next() < 0.5 ? { autoplay: true } : {}),
      ...(next() < 0.2 ? { phase: amount(0, duration) } : {}),
      ...(next() < 0.3 ? { priority: Math.floor(next() * 5) - 2 } : {}),
      ...(next() < 0.3 ? { exclusive: { group: 'g', policy: pick(['interrupt', 'refuse', 'queue']) } } : {}),
    };
  });
  return animatedRoom({
    entities: [
      prop('a', [1, 0.2, 1], [0.4, 0.4, 0.4], true), prop('b', [-1.5, 0.2, -1], [0.4, 0.4, 0.4], true), prop('c', [2, 1, -2]),
      light('l1'), light('l2', [1, 2.6, 1]), toggle('s1'), toggle('s2', [-3, 0.5, 3]),
      logic('ctl', { type: 'animation', clip: 'c0' }),
    ],
    links: [{ from: 's1', to: 'ctl', input: 'start' }],
    animations: { clips, gestures: [{ id: 'nod', label: 'Hoche', keys: [{ t: 0 }, { t: 0.4, headPitch: -20 }, { t: 0.8 }] }] },
  });
}

/** One random command, the same for every world given (the original and its restored copy). */
function command(next: () => number, worlds: readonly World[], clips: readonly string[]) {
  const roll = next();
  const clip = clips[Math.floor(next() * clips.length)]!;
  const value = next();
  const throttle = Math.round((next() * 2 - 1) * 10) / 10;
  const steering = Math.round((next() * 2 - 1) * 10) / 10;
  for (const world of worlds) {
    const engine = world.animation!;
    if (roll < 0.06) engine.play(clip);
    else if (roll < 0.09) engine.stop(clip);
    else if (roll < 0.12) engine.pause(clip, value < 0.5);
    else if (roll < 0.14) engine.seek(clip, value * 3);
    else if (roll < 0.15) engine.reset(clip);
    else if (roll < 0.2) press(world, value < 0.5 ? 's1' : 's2');
    world.drive(roll < 0.5 ? throttle : 0, roll < 0.5 ? steering : 0, TICK);
  }
}

function press(world: World, id: string) {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  world.apply({ type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
}

function check(world: World, where: string) {
  for (const state of world.animation!.describe()) {
    expect(Number.isFinite(state.head) && state.head >= 0, `${where} : position de « ${state.id} » (${state.head})`).toBe(true);
    expect(Number.isFinite(state.time), `${where} : instant de « ${state.id} »`).toBe(true);
  }
  for (const entity of world.room.entities) expect(world.position(entity).every(Number.isFinite), `${where} : place de « ${entity.id} »`).toBe(true);
  expect(world.player.every(Number.isFinite), `${where} : place du robot`).toBe(true);
}

describe('moteur d’animation : salles et commandes au hasard', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) {
    test(`graine ${seed} : 600 pas ; sauvegardes relues à l’identique`, () => {
      const next = random(seed);
      let room: Room | undefined;
      for (let attempt = 0; attempt < 40 && !room; attempt++) {
        const drawn = randomRoom(next);
        if (roomSchema.safeParse(drawn).success) room = drawn;
      }
      expect(room, `graine ${seed} : aucune salle valide tirée`).toBeDefined();
      const world = new World(room!);
      const clips = room!.animations!.clips.map(clip => clip.id);
      for (let step = 0; step < 600; step++) {
        const where = `graine ${seed}, pas ${step}`;
        expect(() => command(next, [world], clips), where).not.toThrow();
        check(world, where);
        if (step % 150 === 75) {
          // Saved now (through JSON, as a file), restored: the two go on the same.
          const saved = JSON.parse(JSON.stringify(world.snapshot()));
          const copy = World.restore(room!, saved);
          expect(copy, `${where} : sauvegarde refusée`).toBeDefined();
          // The commands of the next steps, drawn once and applied to both.
          const fork = random(seed * 1000 + step);
          for (let k = 0; k < 90; k++) command(fork, [world, copy!], clips);
          expect(JSON.stringify(copy!.snapshot()), `${where} : la partie relue diverge`).toBe(JSON.stringify(world.snapshot()));
        }
      }
    });
  }

  test('un solide retenu par le robot hors de sa place se sauvegarde et se relit (trouvé par la graine 11)', () => {
    const room = animatedRoom({
      entities: [prop('gate', [0, 0.5, -1], [1, 1, 0.2], true)],
      animations: { clips: [{ id: 'away', label: 'away', duration: 1, autoplay: true, tracks: [{ id: 'k', type: 'keys', targets: ['gate'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [2, 0, 0] }] }] }] },
    });
    const world = new World(room);
    for (let k = 0; k < 40; k++) world.drive(0, 0, TICK);
    const gate = () => world.position(world.room.entities.find(entity => entity.id === 'gate')!);
    expect(gate()[0]).toBeCloseTo(2, 6);
    // R-01 takes the gate's first place; stopped, the clip asks the gate back there: the robot holds it.
    world.player.splice(0, 3, 0, 0, -1);
    world.animation!.stop('away');
    for (let k = 0; k < 5; k++) world.drive(0, 0, TICK);
    expect(gate()[0]).toBeCloseTo(2, 6);
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(Object.keys(saved.animations.held)).toEqual(['gate']);
    expect(saved.animations.held.gate[0]).toBeCloseTo(2, 6);
    const copy = World.restore(room, saved)!;
    expect(copy).toBeDefined();
    expect(copy.position(copy.room.entities.find(entity => entity.id === 'gate')!)).toEqual(gate());
    expect(JSON.stringify(copy.snapshot())).toBe(JSON.stringify(world.snapshot()));
  });

  test('les salles tirées sont presque toutes valides (le test essaie vraiment ce qu’il prétend)', () => {
    const next = random(99);
    let valid = 0;
    for (let k = 0; k < 100; k++) if (roomSchema.safeParse(randomRoom(next)).success) valid++;
    expect(valid).toBeGreaterThan(80);
  });
});
