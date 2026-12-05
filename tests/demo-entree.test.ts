import { describe, expect, it } from 'vitest';
import document from '../src/content/demos/entree.json';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { findLabScene } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { roomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

/*
 * Demo 3a « Entrée surveillée » (docs/45): the camera, its breaker behind a low passage, the fuse
 * of the door's lock, the frontal scanner and the photocell door, played through the world.
 */
const room: Room = roomSchema.parse(document);
const camera = 'camera-breaker-1-camera';
const door = 'camera-breaker-1-door';
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
const drive = (world: World, x: number, z: number) => {
  for (let i = 0; i < 900; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
  }
  return false;
};
const route = (world: World, points: readonly [number, number][]) => points.every(([x, z]) => drive(world, x, z));
const head = (world: World, direction: 1 | -1, times: number) => {
  for (let i = 0; i < times; i++) world.apply({ type: 'head', direction });
};
const overlap = (a: Entity, b: Entity) => [0, 1, 2].every(axis => Math.abs(a.position[axis]! - b.position[axis]!) < (a.size[axis]! + b.size[axis]!) / 2 - 2e-3);

/** Into the closet, head down: the breaker cuts the camera, the fuse is taken; back out. */
function closet(world: World) {
  expect(drive(world, -2.8, 1.8)).toBe(true);
  // Standing up, R-01 does not fit under the lintel.
  expect(drive(world, -2.8, 3.2)).toBe(false);
  expect(drive(world, -2.8, 1.8)).toBe(true);
  head(world, -1, 5);
  expect(route(world, [[-2.8, 3.2], [-2.2, 3.35]])).toBe(true);
  world.heading = Math.PI;
  expect(world.interact('breaker')).toBe(true);
  settle(world, 0.2);
  expect(world.signalValue('cut')).toBe(false);
  expect(drive(world, -3.15, 3.4)).toBe(true);
  world.heading = Math.PI / 2;
  expect(world.interact('fuse')).toBe(true);
  expect(route(world, [[-2.8, 3.2], [-2.8, 1.8]])).toBe(true);
  head(world, 1, 10);
}

describe('Démo 3a · Entrée surveillée', () => {
  it('est un document de niveau au schéma courant, sans erreur de niveau, chargé par le Lab', async () => {
    expect(document.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(levelIssues(room).filter(issue => issue.severity === 'error')).toEqual([]);
    expect(roomSchema.parse(await findLabScene('demo-entree')!.load()).id).toBe('demo-entree');
  });

  it('modèles adaptés à leur mécanisme, aucun solide n’en chevauche un autre, départ libre', () => {
    const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
    expect(modelled.length).toBeGreaterThan(8);
    for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
    const structure = new Set(['floor', 'ceiling', 'west', 'east', 'north', 'south']);
    const solids = room.entities.filter(entity => entity.solid && !structure.has(entity.id));
    for (const [index, a] of solids.entries()) {
      for (const b of solids.slice(index + 1)) {
        // The pieces of one prefab bay meet on purpose (wall, frame, leaf), and the bays meet their partitions.
        const prefix = (entity: Entity) => /^(camera-breaker-1|door-photocell-1|low-passage-1)-/.exec(entity.id)?.[1];
        const bay = prefix(a) ?? prefix(b);
        if (bay && (prefix(a) === prefix(b) || /^(p1|p2|closet)-/.test(prefix(a) ? b.id : a.id))) continue;
        expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
      }
    }
    expect(new World(room).canSpawn(room.spawn)).toBe(true);
  });

  it('vu par la caméra devant le scanner, R-01 déclenche la sirène et la porte reste fermée', () => {
    const world = new World(room);
    // At the start, out of the camera's reach: nothing sounds.
    settle(world, 10);
    expect(world.active('camera-breaker-1-siren')).toBe(false);
    expect(drive(world, 0.25, 1.0)).toBe(true);
    world.heading = 0;
    let seen = false;
    for (let t = 0; t < 100 && !seen; t++) {
      settle(world, 0.1);
      seen = world.active(camera);
    }
    expect(seen).toBe(true);
    expect(world.active('camera-breaker-1-siren')).toBe(true);
    expect(world.signalValue('hold')).toBe(true);
    settle(world, 1);
    expect(world.active(door)).toBe(false);
  });

  it('se résout de bout en bout : local technique, disjoncteur, fusible, scanner, cellule à la lampe, sortie', () => {
    const world = new World(room);
    closet(world);
    expect(world.active(camera)).toBe(false);
    // The fuse in the box, then R-01 faces the scanner: the door opens.
    expect(route(world, [[-1.0, 1.2], [1.73, 0.75]])).toBe(true);
    world.heading = 0;
    expect(world.interact('fuse-box')).toBe(true);
    expect(world.active(door)).toBe(false);
    expect(drive(world, 0.25, 1.0)).toBe(true);
    world.heading = 0;
    settle(world, 0.5);
    expect(world.signalValue('hold')).toBe(true);
    expect(world.active('camera-breaker-1-siren')).toBe(false);
    settle(world, 1);
    expect(world.active(door)).toBe(true);
    // Through the door, the photocell lit by the robot lamp.
    expect(route(world, [[1.0, 0.9], [1.0, -0.9], [-0.75, -1.2]])).toBe(true);
    world.heading = 0;
    settle(world, 0.5);
    expect(world.signalValue('door-photocell-1-hold')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world, 0.5);
    expect(world.signalValue('door-photocell-1-hold')).toBe(true);
    settle(world, 1);
    expect(route(world, [[-1.5, -1.4], [-1.5, -3.1]])).toBe(true);
    expect(world.canExit(room.entities.find(entity => entity.id === 'exit')!)).toBe(true);
  });

  it('sans fusible, le scanner reconnaît R-01 mais la serrure reste sans courant', () => {
    const world = new World(room);
    expect(drive(world, -2.8, 1.8)).toBe(true);
    head(world, -1, 5);
    expect(route(world, [[-2.8, 3.2], [-2.2, 3.35]])).toBe(true);
    world.heading = Math.PI;
    expect(world.interact('breaker')).toBe(true);
    expect(route(world, [[-2.8, 3.2], [-2.8, 1.8]])).toBe(true);
    head(world, 1, 10);
    expect(route(world, [[-1.0, 1.2], [0.25, 1.0]])).toBe(true);
    world.heading = 0;
    settle(world, 2);
    expect(world.signalValue('hold')).toBe(true);
    expect(world.active(door)).toBe(false);
  });
});
