import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { robotDimensions } from '../src/runtime/robot';
import { ROBOT_MODES } from '../src/runtime/robot-body';

const TICK = 1 / 30;
type Vec = Entity['position'];
const slab = (id: string, position: Vec, size: Vec, extra: Record<string, unknown> = {}) => ({ id, label: id, position, size, color: '#888888', solid: true, ...extra });
/** A thin tile lying on the floor (2 cm: below a step), carrying a physical material. */
const tile = (id: string, material: string, position: [number, number], size: [number, number] = [10, 10], extra: Record<string, unknown> = {}) =>
  slab(id, [position[0], 0.01, position[1]], [size[0], 0.02, size[1]], { physics: { material, ...extra } });
const ramp = (id: string, position: Vec, size: Vec, slope: string, extra: Record<string, unknown> = {}) =>
  ({ id, label: id, position, size, color: '#888888', solid: false, shape: 'ramp', slope, ...extra });

function room(entities: unknown[], spawn: Vec = [0, 0, 0], settings?: unknown) {
  const shell = createClosedRoom('physics-drive', 'Conduite physique', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, ...entities], links: [], ...(settings ? { settings } : {}) });
}
const drive = (world: World, seconds: number, throttle = 1, steering = 0) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK);
};
const fingerprint = (world: World) => JSON.stringify(world.snapshot());

describe('conduite : sol de référence inchangé (ADR 0132)', () => {
  it('sur béton, une dalle sans physique et une dalle « béton » donnent exactement le même trajet', () => {
    const plain = new World(room([slab('dalle', [0, 0.01, 0], [10, 0.02, 10])], [0, 0.02, 0]));
    const concrete = new World(room([tile('dalle', 'concrete', [0, 0])], [0, 0.02, 0]));
    for (const world of [plain, concrete]) {
      drive(world, 1.2, 1, 0.4);
      drive(world, 0.8, -1, -1);
      drive(world, 0.6, 0, 0);
    }
    expect(concrete.snapshot().player).toEqual(plain.snapshot().player);
    expect(concrete.snapshot().heading).toBe(plain.snapshot().heading);
    expect(plain.motion.sliding).toBe(false);
    expect(plain.snapshot().drive).toEqual({ speed: 0, angularSpeed: 0 });
  });
});

describe('conduite : adhérence, inertie et glissement', () => {
  it('sur la glace le robot démarre plus lentement, ses chenilles patinent, et il glisse après avoir lâché', () => {
    const concrete = new World(room([]));
    const ice = new World(room([tile('glace', 'ice', [0, 0])], [0, 0.02, 0]));
    drive(concrete, 0.5);
    drive(ice, 0.5);
    expect(-ice.player[2]).toBeLessThan(-concrete.player[2] * 0.75);
    expect(ice.motion.sliding).toBe(true);
    // The tracks run faster than the robot goes: that is the spin the view draws.
    expect(ice.motion.wheel).toBeGreaterThan(ice.motion.forward + 0.2);
    expect(ice.motion.spin).toBeGreaterThan(0.05);
    drive(concrete, 1.5);
    drive(ice, 1.5);
    const stopConcrete = concrete.player[2];
    const stopIce = ice.player[2];
    drive(concrete, 5, 0);
    drive(ice, 5, 0);
    // Braking distance: a few centimetres on concrete, far more on ice.
    expect(stopConcrete - concrete.player[2]).toBeLessThan(0.25);
    expect(stopIce - ice.player[2]).toBeGreaterThan((stopConcrete - concrete.player[2]) * 2.5);
    expect(ice.motion.sliding).toBe(false);
  });

  it('en virage sur sol huileux le robot dérape : sa vitesse réelle garde un temps son ancienne direction', () => {
    const oily = new World(room([tile('huile', 'oily', [0, 0])], [0, 0.02, 3]));
    const grip = new World(room([tile('caoutchouc', 'rubber', [0, 0])], [0, 0.02, 3]));
    for (const world of [oily, grip]) {
      drive(world, 2);
      drive(world, 0.5, 1, 1);
    }
    expect(Math.abs(oily.motion.lateral)).toBeGreaterThan(0.2);
    expect(Math.abs(grip.motion.lateral)).toBeLessThan(1e-6);
    expect(grip.motion.sliding).toBe(false);
  });

  it('une surface résistante (gravier) réduit la vitesse de pointe', () => {
    const gravel = new World(room([tile('gravier', 'gravel', [0, 0])], [0, 0.02, 4]));
    drive(gravel, 2);
    expect(gravel.motion.forward).toBeCloseTo(robotDimensions.speed * 0.8, 2);
  });

  it('un mur arrête la composante bloquée d’un dérapage : le robot longe l’obstacle sans le traverser', () => {
    const world = new World(room([tile('glace', 'ice', [0, 0]), slab('mur', [0, 0.5, -3], [8, 1, 0.2])], [0, 0.02, 0]));
    drive(world, 4, 1, 0.05);
    expect(world.player[2]).toBeGreaterThan(-3 + 0.1 + robotDimensions.radius - 1e-6);
    drive(world, 2, 0, 0);
    expect(world.snapshot().drive.slip).toBeUndefined();
  });

  it('l’instantané pris en plein dérapage reprend exactement la même trajectoire', () => {
    const input = room([tile('glace', 'ice', [0, 0])], [0, 0.02, 0]);
    const world = new World(input);
    drive(world, 1.5, 1, 1);
    expect(world.snapshot().drive.slip).toBeDefined();
    const copy = World.restore(input, JSON.parse(fingerprint(world)))!;
    for (const each of [world, copy]) drive(each, 1, -0.5, -1);
    expect(fingerprint(copy)).toBe(fingerprint(world));
  });
});

describe('conduite : pentes', () => {
  const slope = () => [ramp('rampe', [0, 0.45, -2.5], [1.2, 0.9, 3], '-z'), slab('quai', [0, 0.45, -5], [1.2, 0.9, 2])];

  it('le robot ralentit en montée et accélère en descente, sans changer sur le plat', () => {
    const flat = new World(room([]));
    const up = new World(room(slope()));
    drive(flat, 1.5);
    drive(up, 1.5);
    expect(flat.motion.forward).toBeCloseTo(robotDimensions.speed, 6);
    expect(up.player[1]).toBeGreaterThan(0.1);
    const sine = 0.9 / Math.hypot(0.9, 3);
    expect(up.motion.forward).toBeCloseTo(robotDimensions.speed * (1 - ROBOT_MODES.tall.drive.climb * sine), 2);
    // Down the same ramp, a little faster than on the flat.
    const down = new World(room(slope(), [0, 0.9, -4.6]));
    drive(down, 0.4, 0, -1);
    while (Math.abs(Math.abs(down.heading) - Math.PI) > 0.05) drive(down, TICK, 0, -1);
    drive(down, 1);
    expect(down.player[1]).toBeLessThan(0.9);
    expect(down.motion.forward).toBeGreaterThan(robotDimensions.speed * 1.05);
  });

  it('sur une rampe verglacée, le robot à l’arrêt glisse vers le bas ; sur béton il tient', () => {
    const icy = new World(room([ramp('rampe', [0, 0.45, -2.5], [1.2, 0.9, 3], '-z', { physics: { material: 'ice' } }), slab('quai', [0, 0.45, -5], [1.2, 0.9, 2])], [0, 0.45, -2.5]));
    const dry = new World(room(slope(), [0, 0.45, -2.5]));
    for (const world of [icy, dry]) drive(world, 0.1, 0, 0);
    const start = icy.player[2];
    for (const world of [icy, dry]) drive(world, 1, 0, 0);
    expect(dry.player[2]).toBeCloseTo(-2.5, 9);
    expect(icy.player[2]).toBeGreaterThan(start + 0.3);
    expect(icy.player[1]).toBeLessThan(0.45);
  });
});

describe('équilibre au bord d’une plateforme', () => {
  const deck = () => [slab('quai', [0, 0.25, 0], [2, 0.5, 2])];

  it('le robot dépasse du bord sans tomber tant que son centre de gravité reste soutenu', () => {
    const world = new World(room(deck(), [0, 0.5, -0.9]));
    drive(world, 5, 0, 0);
    expect(world.player[1]).toBe(0.5);
    expect(world.motion.teeter).toBe(0);
  });

  it('centre de gravité au-delà du bord : il vacille, puis bascule et tombe (il ne reste plus suspendu)', () => {
    // Its centre 6 cm past the edge: before ADR 0132 it hung there for ever (14 cm of track left).
    const world = new World(room(deck(), [0, 0.5, -1.06]));
    drive(world, 0.2, 0, 0);
    expect(world.player[1]).toBe(0.5);
    expect(world.snapshot().balance?.teeter).toBeGreaterThan(0);
    drive(world, 2, 0, 0);
    expect(world.player[1]).toBe(0);
    expect(world.player[2]).toBeLessThan(-1.2);
    expect(world.snapshot().balance).toBeUndefined();
  });

  it('reculer à temps rétablit l’équilibre', () => {
    const world = new World(room(deck(), [0, 0.5, -0.9]));
    // Creep forward until it teeters, then back off at once.
    while (world.motion.teeter === 0 && world.player[2] > -1.3) drive(world, TICK, 0.3);
    expect(world.motion.teeter).toBeGreaterThan(0);
    drive(world, 0.6, -1);
    drive(world, 1, 0);
    expect(world.player[1]).toBe(0.5);
    expect(world.snapshot().balance).toBeUndefined();
  });

  it('le mode humanoïde bascule plus tôt que le mode compact au même endroit', () => {
    const settings = { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' } };
    const fallAfter = (mode: 'compact' | 'humanoid') => {
      const world = new World(room(deck(), [0, 0.5, -1.06], settings));
      expect(world.apply({ type: 'mode', mode })).toBe(true);
      let ticks = 0;
      while (world.player[1] > 0.4 && ticks < 300) { world.drive(0, 0, TICK); ticks++; }
      return ticks;
    };
    expect(fallAfter('humanoid')).toBeLessThan(fallAfter('compact'));
  });

  it('deux dalles jointives à la même hauteur ne font pas un bord', () => {
    const world = new World(room([slab('a', [0, 0.25, 0], [2, 0.5, 2]), slab('b', [0, 0.25, -2], [2, 0.5, 2])], [0, 0.5, 0]));
    drive(world, 1.6);
    expect(world.player[1]).toBe(0.5);
    expect(world.player[2]).toBeLessThan(-1.2);
    expect(world.motion.teeter).toBe(0);
  });

  it('une marche plus basse qu’un seuil n’est pas un vide : le robot descend sans basculer', () => {
    const world = new World(room([slab('marche', [0, 0.03, 0], [2, 0.06, 2])], [0, 0.06, 0]));
    drive(world, 2);
    expect(world.player[1]).toBe(0);
    expect(world.snapshot().balance).toBeUndefined();
  });

  it('une bascule en cours est dans l’instantané et se rejoue à l’identique', () => {
    const input = room(deck(), [0, 0.5, -1.06]);
    const world = new World(input);
    drive(world, 0.4, 0, 0);
    const copy = World.restore(input, JSON.parse(fingerprint(world)))!;
    for (const each of [world, copy]) drive(each, 1.5, 0, 0);
    expect(fingerprint(copy)).toBe(fingerprint(world));
  });
});

describe('support interdit (physics.support)', () => {
  it('un solide bas sans support n’est pas franchi en roulant ; le même avec support l’est', () => {
    const barred = new World(room([slab('rail', [0, 0.02, -1], [3, 0.04, 0.2], { physics: { support: false } })]));
    const step = new World(room([slab('rail', [0, 0.02, -1], [3, 0.04, 0.2])]));
    drive(barred, 2);
    drive(step, 2);
    expect(step.player[2]).toBeLessThan(-1.5);
    expect(barred.player[2]).toBeGreaterThan(-1 + 0.1 + robotDimensions.radius - 1e-6);
    expect(barred.player[1]).toBe(0);
  });
});
