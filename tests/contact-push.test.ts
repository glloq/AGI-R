import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { PUSH_SPEED, PUSH_STEP } from '../src/runtime/push-blocks';
import { robotDimensions } from '../src/runtime/robot';

const TICK = 1 / 30;
const crate = (id: string, position: Entity['position'], extra: Record<string, unknown> = {}) => ({
  id, label: id, position, size: [0.4, 0.4, 0.4], color: '#996633', solid: true, mechanism: { type: 'push-block', weight: 5 }, ...extra,
});
const wall = (id: string, position: Entity['position'], size: Entity['size']) => ({ id, label: id, position, size, color: '#888888', solid: true });

/** A 6 × 6 m room; the robot at the origin faces −z (heading 0), the crate 50 cm ahead of it. */
function room(entities: unknown[], links: unknown[] = []) {
  const shell = createClosedRoom('contact-push', 'Poussée au contact', { width: 6, depth: 6, height: 3 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0], entities: [...shell.entities, ...entities], links });
}
const at = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
const drive = (world: World, seconds: number, throttle = 1, steering = 0) => {
  for (let tick = 0; tick < Math.round(seconds / TICK); tick++) world.drive(throttle, steering, TICK);
};
/** Distance between the robot's front and the crate's near face, along z. */
const gap = (world: World, id = 'crate') => world.player[2] - robotDimensions.radius - (at(world, id)[2] + 0.2);

describe('poussée au contact (ADR 0086)', () => {
  it('le robot qui roule contre la caisse la pousse devant lui, ralenti, sans la traverser', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5])]));
    drive(world, 2);
    const [x, y, z] = at(world, 'crate');
    expect(x).toBe(0);
    expect(y).toBeCloseTo(0.2, 9);
    expect(z).toBeLessThan(-0.9);
    // Against it: the next tick starts free, and nothing overlaps.
    expect(gap(world)).toBeGreaterThan(0);
    expect(gap(world)).toBeLessThan(1e-5);
    // Slowed: at most PUSH_SPEED per second while pushing.
    const before = world.player[2];
    drive(world, 1);
    expect(before - world.player[2]).toBeLessThanOrEqual(PUSH_SPEED + 1e-9);
    expect(before - world.player[2]).toBeGreaterThan(PUSH_SPEED * 0.9);
  });

  it('une courte impulsion place la caisse à quelques centimètres près', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.401])]));
    const start = at(world, 'crate')[2];
    // Three ticks of throttle (0.1 s), then let go: the tracks brake.
    drive(world, 0.1);
    drive(world, 1, 0);
    const moved = start - at(world, 'crate')[2];
    expect(moved).toBeGreaterThan(0);
    expect(moved).toBeLessThan(PUSH_STEP);
  });

  it('contre un mur, ni la caisse ni le robot n’avancent', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), wall('stop', [0, 0.5, -0.75], [1, 1, 0.1])]));
    drive(world, 2);
    expect(at(world, 'crate')[2]).toBeCloseTo(-0.5, 9);
    expect(gap(world)).toBeGreaterThanOrEqual(0);
  });

  it('un mur d’un centimètre n’est jamais traversé, même à pleine vitesse', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), wall('thin', [0, 0.5, -1.5], [1, 1, 0.01])]));
    drive(world, 5);
    // The crate's far face stops at the wall's near face (z −1.495): up to contact, never through.
    expect(at(world, 'crate')[2] - 0.2).toBeGreaterThanOrEqual(-1.495);
    expect(at(world, 'crate')[2] - 0.2).toBeLessThan(-1.495 + 1e-5);
    // And the robot against the crate.
    expect(gap(world)).toBeLessThan(1e-5);
  });

  it('en biais, la caisse part vers le cap du tank et pivote contre son avant (ADR 0151)', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5])]));
    // Turned 30° to the left (towards −x as well as −z): the crate goes that way too, and turns.
    world.heading = Math.PI / 6;
    for (let tick = 0; tick < 90; tick++) world.drive(1, 0, TICK);
    const block = world.room.entities.find(entity => entity.id === 'crate')!;
    expect(at(world, 'crate')[0]).toBeLessThan(-0.05);
    expect(at(world, 'crate')[2]).toBeLessThan(-0.7);
    // It turns until a face lies nearly flat against the tank's front (a square every quarter turn).
    const quarter = Math.PI / 2;
    const off = (yaw: number) => Math.abs(((yaw - Math.PI / 6) % quarter + quarter * 1.5) % quarter - quarter / 2);
    expect(off(0)).toBeCloseTo(Math.PI / 6, 9);
    expect(off(world.blockAngle(block))).toBeLessThan(0.15);
    expect(world.player[0]).toBeLessThan(0);
  });

  it('deux caisses côte à côte bloquent le robot (pas de poussée en chaîne)', () => {
    const world = new World(room([crate('left', [-0.21, 0.2, -0.5]), crate('right', [0.21, 0.2, -0.5])]));
    drive(world, 1);
    expect(at(world, 'left')[2]).toBe(-0.5);
    expect(at(world, 'right')[2]).toBe(-0.5);
  });

  it('une caisse en pousse pas une autre : la seconde l’arrête', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), crate('next', [0, 0.2, -1.2])]));
    drive(world, 4);
    // Faces in contact (0.4 m apart at most), the second never moved.
    expect(at(world, 'next')[2]).toBe(-1.2);
    expect(at(world, 'crate')[2]).toBeGreaterThanOrEqual(-0.8 - 1e-9);
  });

  it('ce qui est posé sur la caisse part avec elle', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), crate('top', [0, 0.6, -0.5])]));
    drive(world, 2);
    const [, , z] = at(world, 'crate');
    expect(at(world, 'top')[2]).toBeCloseTo(z, 9);
    expect(at(world, 'top')[1]).toBeCloseTo(0.6, 9);
  });

  it('poussée d’un rebord, la caisse tombe au sol', () => {
    const world = new World(room([wall('ledge', [0, 0.25, -1], [2, 0.5, 2]), crate('crate', [0, 0.7, -0.5])]));
    world.player.splice(0, 3, 0, 0.5, 0);
    // 1.7 m to the edge at PUSH_SPEED.
    drive(world, 6);
    // Off the far edge (z −2), it rests on the floor.
    expect(at(world, 'crate')[1]).toBeCloseTo(0.2, 9);
    expect(at(world, 'crate')[2]).toBeLessThan(-2);
  });

  it('allume une plaque de poids et se rejoue à l’identique depuis un instantané', () => {
    const plate = { id: 'plate', label: 'Plaque', position: [0, 0.015, -1.4], size: [0.5, 0.03, 0.5], color: '#75d9af', solid: false, mechanism: { type: 'weight-plate', threshold: 5 } };
    const make = () => new World(room([crate('crate', [0, 0.2, -0.5]), plate]));
    const world = make();
    drive(world, 1);
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    expect(world.active('plate')).toBe(false);
    // Two seconds later, the crate's centre is on the plate (−1.3 m).
    drive(world, 1);
    expect(world.active('plate')).toBe(true);
    drive(world, 1);
    expect(world.active('plate')).toBe(false);
    const again = World.restore(make().room, snapshot)!;
    drive(again, 2);
    expect(again.snapshot()).toEqual(world.snapshot());
  });

  it('un objet bas (sous une marche) se franchit au lieu d’être poussé', () => {
    const world = new World(room([crate('crate', [0, 0.03, -0.5], { size: [0.4, 0.06, 0.4] })]));
    drive(world, 1);
    expect(at(world, 'crate')[2]).toBe(-0.5);
    expect(world.player[2]).toBeLessThan(-0.5);
  });
});

describe('pas de E (v36)', () => {
  it('5 cm par défaut, ou le pas de l’auteur entre 2 et 10 cm', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), crate('fine', [1.5, 0.2, -0.5], { mechanism: { type: 'push-block', weight: 5, step: 0.02 } })]));
    world.player.splice(0, 3, 0, 0, 0);
    expect(world.interact('crate')).toBe(true);
    expect(at(world, 'crate')[2]).toBeCloseTo(-0.55, 9);
    world.player.splice(0, 3, 1.5, 0, 0);
    expect(world.interact('fine')).toBe(true);
    expect(at(world, 'fine')[2]).toBeCloseTo(-0.52, 9);
  });

  it('refuse un pas hors de 2 à 10 cm', () => {
    for (const step of [0.01, 0.25]) {
      expect(() => room([crate('crate', [0, 0.2, -0.5], { mechanism: { type: 'push-block', weight: 5, step } })])).toThrow();
    }
  });
});

describe('effort de R-01 (T7, docs/36 § 6.3) : lecture seule', () => {
  it('pousser une caisse est un effort ; rouler librement n’en est pas un ; rester appuyé au mur plus d’une seconde, si', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5])]));
    world.drive(1, 0, TICK);
    expect(world.straining).toBe(false);
    drive(world, 1.5);
    expect(world.straining).toBe(true);
    drive(world, 0.5, 0);
    expect(world.straining).toBe(false);
    // The robot turned towards the free side wall (+x), driven against it.
    const free = new World(room([]));
    free.heading = -Math.PI / 2;
    drive(free, 2);
    expect(free.straining).toBe(false);
    // 3 m to the wall at 1.3 m/s, then more than a second against it.
    drive(free, 0.6);
    expect(free.straining).toBe(false);
    drive(free, 1.2);
    expect(free.straining).toBe(true);
    drive(free, 0.5, 0);
    expect(free.straining).toBe(false);
  });
});

describe('poussée en biais et rotation des caisses (ADR 0151)', () => {
  const block = (world: World, id = 'crate') => world.room.entities.find(entity => entity.id === id)!;

  it('poussée droite décalée : la caisse avance droit, sans tourner (contact à plat)', () => {
    const world = new World(room([crate('crate', [0.12, 0.2, -0.5])]));
    drive(world, 3);
    expect(at(world, 'crate')[0]).toBeCloseTo(0.12, 6);
    expect(at(world, 'crate')[2]).toBeLessThan(-1.5);
    expect(world.blockAngle(block(world))).toBe(0);
  });

  it('à 15°, la caisse se met à plat contre l’avant du tank puis suit son cap', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5])]));
    world.heading = Math.PI / 12;
    drive(world, 4);
    expect(world.blockAngle(block(world))).toBeCloseTo(Math.PI / 12, 2);
    const [x, , z] = at(world, 'crate');
    // Its way since it lay flat: along the heading (−sin, −cos).
    expect(Math.abs(Math.atan2(-x, -z) - Math.PI / 12)).toBeLessThan(0.1);
  });

  it('une caisse tournée s’arrête contre un mur au contact, sans le traverser ni rester à distance', () => {
    const world = new World(room([crate('crate', [0, 0.2, -0.5]), wall('stop', [0, 0.5, -1.6], [3, 1, 0.1])]));
    world.heading = Math.PI / 12;
    drive(world, 6);
    const yaw = world.blockAngle(block(world));
    expect(Math.abs(yaw)).toBeGreaterThan(0.1);
    const [, , z] = at(world, 'crate');
    // The turned box's farthest corner along −z, against the wall's face at z −1.55.
    const reach = 0.2 * (Math.abs(Math.cos(yaw)) + Math.abs(Math.sin(yaw)));
    expect(z - reach).toBeGreaterThanOrEqual(-1.55 - 1e-6);
    expect(z - reach).toBeLessThan(-1.55 + 0.003);
  });

  it('tourner sur place contre une caisse la pousse ; contre un mur, le robot ne tourne pas', () => {
    const free = new World(room([crate('crate', [0, 0.2, -0.5])]));
    free.player[2] = -0.09;
    drive(free, 1, 0, 1);
    expect(at(free, 'crate')[2]).toBeLessThan(-0.5);
    expect(Math.abs(free.heading)).toBeGreaterThan(1);
    const stuck = new World(room([crate('crate', [0, 0.2, -0.5]), wall('stop', [0, 0.5, -0.75], [3, 1, 0.1])]));
    stuck.player[2] = -0.09;
    drive(stuck, 1, 0, 1);
    expect(at(stuck, 'crate')[2]).toBe(-0.5);
    expect(Math.abs(stuck.heading)).toBeLessThan(0.1);
  });

  it('le lacet se sauvegarde et se rejoue à l’identique', () => {
    const make = () => new World(room([crate('crate', [0, 0.2, -0.5])]));
    const world = make();
    world.heading = Math.PI / 12;
    drive(world, 1);
    const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
    expect(snapshot.blockYaw.crate).not.toBe(0);
    const again = World.restore(make().room, snapshot)!;
    drive(world, 1);
    drive(again, 1);
    expect(again.snapshot()).toEqual(world.snapshot());
  });

  it('sur la glace, les chenilles patinent : une caisse que le compact pousse depuis le béton ne part pas', () => {
    const heavy = { physics: { material: 'wood', mass: 40 } };
    const slab = (id: string, z: number, depth: number, material: string) => ({ id, label: id, position: [0, 0.01, z], size: [5, 0.02, depth], color: '#ddeeff', solid: true, physics: { material } });
    const push = (under: string) => {
      // The crate on a rubber mat; the robot behind it on `under`.
      const world = new World(room([slab('mat', -1.35, 2.3, 'rubber'), slab('tiles', 1.05, 2.5, under), crate('crate', [0, 0.22, -0.5], heavy)]));
      world.player.splice(0, 3, 0, 0.02, 0.3);
      drive(world, 1.5);
      return at(world, 'crate')[2];
    };
    expect(push('concrete')).toBeLessThan(-0.6);
    expect(push('ice')).toBe(-0.5);
  });
});
