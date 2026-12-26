import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { PUSH_SPEED, PUSH_STEP } from '../src/runtime/push-blocks';

const TICK = 1 / 30;
type Vec = Entity['position'];
const crate = (id: string, position: Vec, physics?: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  id, label: id, position, size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 }, ...(physics ? { physics } : {}), ...extra,
});
const slab = (id: string, position: Vec, size: Vec, extra: Record<string, unknown> = {}) => ({ id, label: id, position, size, color: '#888888', solid: true, ...extra });
const ramp = (id: string, position: Vec, size: Vec, slope: string, extra: Record<string, unknown> = {}) =>
  ({ id, label: id, position, size, color: '#888888', solid: false, shape: 'ramp', slope, ...extra });

function room(entities: unknown[], spawn: Vec = [0, 0, 0], extra: Record<string, unknown> = {}) {
  const shell = createClosedRoom('physics-blocks', 'Blocs physiques', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...shell, spawn, entities: [...shell.entities, ...entities], links: [], ...extra });
}
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
const drive = (world: World, seconds: number, throttle = 1, steering = 0) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK);
};
const modes = { settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' } } };
const fingerprint = (world: World) => JSON.stringify(world.snapshot());

describe('blocs : sans « physics », rien ne change (ADR 0132)', () => {
  it('un bloc sans physique est poussé à la vitesse de poussée et s’arrête net, sans dynamique éveillée', () => {
    const world = new World(room([crate('caisse', [0, 0.2, -0.5])]));
    drive(world, 2);
    const before = at(world, 'caisse')[2];
    drive(world, 1);
    expect(before - at(world, 'caisse')[2]).toBeGreaterThan(PUSH_SPEED * 0.9);
    const stopped = at(world, 'caisse')[2];
    drive(world, 1, 0);
    // The tracks brake over a few ticks; the block itself has no speed of its own.
    expect(stopped - at(world, 'caisse')[2]).toBeLessThan(0.05);
    expect(world.blockStats).toEqual({ dynamic: 0, awake: 0, tests: 0 });
    expect(world.snapshot().blockMotion).toBeUndefined();
  });
});

describe('blocs : retenus par R-01', () => {
  it('un bloc qui tombe sur R-01 attend, éveillé, et finit sa chute quand R-01 est parti ; une sauvegarde n’y change rien', () => {
    const world = new World(room([crate('caisse', [0, 2.2, 0], { gravity: true })]));
    drive(world, 2, 0);
    const held = at(world, 'caisse')[1];
    expect(held).toBeGreaterThan(0.4);
    expect(world.blockStats.awake).toBe(1);
    const saved = world.snapshot();
    world.player[0] = 3;
    drive(world, 2, 0);
    expect(at(world, 'caisse')[1]).toBeCloseTo(0.2, 3);
    expect(world.blockStats.awake).toBe(0);
    const again = World.restore(world.room, saved)!;
    expect(at(again, 'caisse')[1]).toBeCloseTo(held, 6);
    again.player[0] = 3;
    drive(again, 2, 0);
    expect(at(again, 'caisse')[1]).toBeCloseTo(0.2, 3);
  });
});

describe('blocs : masse, résistance et seuil', () => {
  it('une caisse légère suit à pleine vitesse, une armoire lourde avance lentement, une trop lourde ne bouge pas', () => {
    const travel = (mass: number) => {
      const world = new World(room([crate('caisse', [0, 0.2, -0.5], { mass })]));
      drive(world, 3);
      return -0.5 - at(world, 'caisse')[2];
    };
    const light = travel(5);
    const heavy = travel(35);
    expect(light).toBeGreaterThan(1);
    expect(heavy).toBeGreaterThan(0.2);
    expect(heavy).toBeLessThan(light * 0.55);
    expect(travel(60)).toBe(0);
  });

  it('un bloc trop lourd pour le mode debout se pousse en mode compact, pas en mode humanoïde', () => {
    const pushed = (mode: 'compact' | 'tall' | 'humanoid') => {
      const world = new World(room([crate('armoire', [0, 0.2, -0.5], { mass: 50 })], [0, 0, 0], modes));
      if (mode !== 'tall') expect(world.apply({ type: 'mode', mode })).toBe(true);
      drive(world, 2);
      return -0.5 - at(world, 'armoire')[2];
    };
    expect(pushed('tall')).toBe(0);
    expect(pushed('humanoid')).toBe(0);
    expect(pushed('compact')).toBeGreaterThan(0.1);
  });

  it('le sol compte : la même caisse lourde part sur un sol huileux, pas sur du caoutchouc', () => {
    const pushed = (material: string) => {
      const world = new World(room([slab('sol', [0, 0.01, -2], [4, 0.02, 6], { physics: { material } }), crate('caisse', [0, 0.22, -1.5], { mass: 38 })], [0, 0, 0.6]));
      drive(world, 4);
      return -1.5 - at(world, 'caisse')[2];
    };
    expect(pushed('rubber')).toBe(0);
    expect(pushed('oily')).toBeGreaterThan(0.3);
  });

  it('le seuil s’ajoute au démarrage, la résistance ralentit la poussée', () => {
    const run = (physics: Record<string, unknown>) => {
      const world = new World(room([crate('caisse', [0, 0.2, -0.5], physics)]));
      drive(world, 2);
      return -0.5 - at(world, 'caisse')[2];
    };
    expect(run({ mass: 10, threshold: 35 })).toBe(0);
    expect(run({ mass: 10, threshold: 20 })).toBeGreaterThan(0.3);
    expect(run({ resistance: 0.5 })).toBeLessThan(run({}) * 0.6);
  });

  it('E garde son pas exact sur un bloc physique, et refuse un bloc trop lourd pour le mode', () => {
    const world = new World(room([crate('caisse', [0, 0.2, -0.75], { mass: 10, inertia: 1 })]));
    expect(world.interact('caisse')).toBe(true);
    expect(at(world, 'caisse')[2]).toBeCloseTo(-0.75 - PUSH_STEP, 9);
    drive(world, 0.5, 0);
    expect(at(world, 'caisse')[2]).toBeCloseTo(-0.75 - PUSH_STEP, 9);
    const heavy = new World(room([crate('caisse', [0, 0.2, -0.75], { mass: 80 })]));
    expect(heavy.interact('caisse')).toBe(false);
    expect(at(heavy, 'caisse')[2]).toBe(-0.75);
  });
});

describe('blocs : inertie et sommeil', () => {
  it('avec de l’inertie, la caisse lâchée glisse encore, bien plus loin sur un sol huileux, puis s’endort', () => {
    const glide = (material?: string) => {
      const floor = material ? [slab('sol', [0, 0.01, -3], [4, 0.02, 9], { physics: { material } })] : [];
      const world = new World(room([...floor, crate('caisse', [0, material ? 0.22 : 0.2, -1.5], { inertia: 1 })], [0, 0, 0.5]));
      while (at(world, 'caisse')[2] > -2) world.drive(1, 0, TICK);
      // Let go: the robot is held back at once (reverse), the block goes on alone.
      const released = at(world, 'caisse')[2];
      drive(world, 0.2, -1);
      drive(world, 6, 0);
      expect(world.blockStats.awake).toBe(0);
      return released - at(world, 'caisse')[2];
    };
    const concrete = glide();
    const oily = glide('oily');
    expect(concrete).toBeGreaterThan(0.01);
    expect(concrete).toBeLessThan(0.12);
    expect(oily).toBeGreaterThan(concrete * 3);
  });

  it('une caisse qui glisse s’arrête contre un mur, sans le traverser', () => {
    const world = new World(room([slab('glace', [0, 0.01, -3], [4, 0.02, 9], { physics: { material: 'ice' } }), slab('mur', [0, 0.5, -2.7], [4, 1, 0.2]),
      crate('caisse', [0, 0.22, -1.5], { inertia: 1 })], [0, 0, 0.5]));
    while (at(world, 'caisse')[2] > -2.2) world.drive(1, 0, TICK);
    drive(world, 0.2, -1);
    drive(world, 8, 0);
    // Up to the wall (its face at z = -2.6), a micron short of it.
    expect(at(world, 'caisse')[2]).toBeGreaterThan(-2.4);
    expect(at(world, 'caisse')[2]).toBeLessThan(-2.4 + 1e-5);
    expect(world.blockStats.awake).toBe(0);
  });
});

describe('blocs : gravité, bords et empilement', () => {
  const deck = slab('quai', [0, 0.3, -1], [2, 0.6, 3]);

  it('sans gravité, le bloc poussé hors du quai est posé d’un coup, comme avant', () => {
    const world = new World(room([deck, crate('caisse', [0, 0.8, -2.2], {})], [0, 0.6, -1]));
    let lowest = 1;
    let airborne = 0;
    for (let tick = 0; tick < 150; tick++) {
      world.drive(1, 0, TICK);
      const y = at(world, 'caisse')[1];
      if (y < 0.8 - 1e-6 && y > 0.2 + 1e-6) airborne++;
      lowest = Math.min(lowest, y);
    }
    expect(lowest).toBeCloseTo(0.2, 9);
    expect(airborne).toBe(0);
  });

  it('avec la gravité, il bascule quand son centre passe le bord, puis tombe progressivement et se pose', () => {
    const world = new World(room([deck, crate('caisse', [0, 0.8, -2.2], { gravity: true })], [0, 0.6, -1]));
    let airborne = 0;
    let edge: number | undefined;
    for (let tick = 0; tick < 240; tick++) {
      world.drive(tick < 120 ? 1 : 0, 0, TICK);
      const [, y, z] = at(world, 'caisse');
      if (y < 0.8 - 1e-6 && y > 0.2 + 1e-6) {
        airborne++;
        edge ??= z;
      }
    }
    expect(airborne).toBeGreaterThan(4);
    // It left the quay once clear of it (its near face past the edge at z = -2.5).
    expect(edge!).toBeLessThan(-2.7 + 1e-6);
    expect(at(world, 'caisse')[1]).toBeCloseTo(0.2, 9);
    expect(world.blockStats.awake).toBe(0);
  });

  it('un bloc qui tombe s’empile sur celui qui est dessous', () => {
    const world = new World(room([deck, crate('haut', [0, 0.8, -2.2], { gravity: true }), crate('bas', [0, 0.2, -2.9], { gravity: true })], [0, 0.6, -1]));
    while (at(world, 'haut')[1] > 0.6 + 1e-6) world.drive(1, 0, TICK);
    drive(world, 0.1, -1);
    drive(world, 2, 0);
    const [, y, z] = at(world, 'haut');
    expect(z).toBeLessThan(-2.7);
    expect(y).toBeCloseTo(0.6, 6);
    expect(at(world, 'bas')[1]).toBeCloseTo(0.2, 9);
  });

  it('« carry: false » : ce qui est posé dessus reste en place et tombe quand le bloc est parti', () => {
    const world = new World(room([crate('porteur', [0, 0.2, -0.5], { carry: false }), crate('charge', [0, 0.6, -0.5], { gravity: true })]));
    // The head one notch down (the tall tank starts one up): R-01 passes under the load.
    world.apply({ type: 'head', direction: -1 });
    drive(world, 3);
    drive(world, 2, 0);
    expect(at(world, 'porteur')[2]).toBeLessThan(-1.2);
    // Left behind: it slips off the back of the block that drives away, and ends on the floor.
    expect(at(world, 'charge')[2]).toBeGreaterThan(-0.9);
    expect(at(world, 'charge')[1]).toBeCloseTo(0.2, 9);
  });

  it('par défaut la charge part avec le bloc physique (empilement conservé)', () => {
    const world = new World(room([crate('porteur', [0, 0.2, -0.5], { mass: 5 }), crate('charge', [0, 0.6, -0.5], { mass: 1 })]));
    drive(world, 2);
    expect(at(world, 'charge')[2]).toBeCloseTo(at(world, 'porteur')[2], 9);
    expect(at(world, 'charge')[1]).toBeCloseTo(0.6, 9);
  });
});

describe('blocs : rampes', () => {
  const slope = (physics?: Record<string, unknown>) => ramp('rampe', [0, 0.45, -2.5], [1.2, 0.9, 3], '-z', physics ? { physics } : {});

  it('un bloc glissant posé sur une rampe verglacée la dévale et s’arrête sur le plat ; sur béton il tient', () => {
    const settle = (material?: string) => {
      const world = new World(room([slope(material ? { material } : undefined), crate('bloc', [0, 0.54 + 0.2, -2.6], { slide: true })], [3, 0, 3]));
      drive(world, 8, 0);
      expect(world.blockStats.awake).toBe(0);
      return at(world, 'bloc');
    };
    const dry = settle();
    expect(dry[2]).toBeCloseTo(-2.6, 6);
    expect(dry[1]).toBeGreaterThan(0.5);
    const icy = settle('ice');
    expect(icy[2]).toBeGreaterThan(-0.8);
    expect(icy[1]).toBeCloseTo(0.2, 6);
  });

  it('un bloc sans « slide » ignore la rampe, comme avant', () => {
    const world = new World(room([slope({ material: 'ice' }), crate('bloc', [0, 0.2, -2.6], {})], [3, 0, 3]));
    drive(world, 2, 0);
    expect(at(world, 'bloc')).toEqual([0, 0.2, -2.6]);
  });
});

describe('blocs : déterminisme et supports mobiles', () => {
  it('un instantané pris pendant une glissade et une chute se rejoue à l’identique', () => {
    const input = room([slab('quai', [0, 0.3, -1], [2, 0.6, 3]), crate('caisse', [0, 0.8, -1.8], { gravity: true, inertia: 1, mass: 4 }),
      slab('glace', [0, 0.01, -4], [4, 0.02, 3], { physics: { material: 'ice' } })], [0, 0.6, -0.6]);
    const world = new World(input);
    drive(world, 1.4);
    drive(world, 0.1, -1);
    expect(world.snapshot().blockMotion).toBeDefined();
    const copy = World.restore(input, JSON.parse(fingerprint(world)))!;
    expect(copy).toBeDefined();
    for (const each of [world, copy]) drive(each, 3, 0);
    expect(fingerprint(copy)).toBe(fingerprint(world));
  });

  it('un bloc qui glisse ne rentre jamais dans le robot', () => {
    const world = new World(room([ramp('rampe', [0, 0.45, -2.5], [1.2, 0.9, 3], '-z', { physics: { material: 'ice' } }), crate('bloc', [0, 0.9, -3], { slide: true })], [0, 0, 0.2]));
    drive(world, 6, 0);
    const [, , z] = at(world, 'bloc');
    expect(world.player[2] - z).toBeGreaterThanOrEqual(0.2 + 0.2 - 1e-6);
  });
});
