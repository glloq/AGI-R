import { expect, it } from 'vitest';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { doorGallery2Room } from '../src/content/door-gallery-2-lab';
import { doorPrefabs2 } from '../src/content/door-prefabs-2';
import { turnedPrefab } from '../src/content/door-prefabs';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';

const room = doorGallery2Room();
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) world.step(0, 0, 1 / 30);
};
/** Heading that faces the world direction (x, z): 0 faces −z, π faces +z. */
const facing = (x: number, z: number) => Math.atan2(-x, -z);
/** R-01 `gap` m in front of a control on a row's wall (at z = ±2), facing it. */
const reach = (world: World, id: string, gap = 0.62) => {
  const [x, , z] = entity(id).position;
  const row = z < 0 ? -2 : 2;
  const away = Math.sign(z - row);
  world.player.splice(0, 3, Math.max(-5.7, Math.min(5.7, x)), 0, z + away * gap);
  world.heading = away > 0 ? 0 : Math.PI;
};
const press = (world: World, id: string) => {
  reach(world, id);
  return world.interact(id);
};
/** R-01 at (x, z) facing the entity `id`, then E on it. */
const take = (world: World, id: string, x: number, z: number) => {
  const [ex, , ez] = entity(id).position;
  world.player.splice(0, 3, x, 0, z);
  world.heading = facing(ex - x, ez - z);
  return world.interact(id);
};
/** Drives R-01 straight across a row at `x`, from the hall towards the strip behind; true if it gets there. */
const through = (world: World, x: number, row: -2 | 2) => {
  const way = Math.sign(row);
  world.player.splice(0, 3, x, 0, row - way * 1.7);
  for (let i = 0; i < 150 && Math.abs(world.player[2]) < Math.abs(row) + 0.8; i++) world.step(0, way, 1 / 30);
  return Math.abs(world.player[2]) >= Math.abs(row) + 0.8;
};

it('chaque porte et commande de la galerie 2 porte un modèle prévu pour sa mécanique', () => {
  const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
  for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
  const horizontal = room.entities.filter(item => item.mechanism?.type === 'door' && item.mechanism.swing &&
    (item.mechanism.swing.hinge[1] === 'y' || item.mechanism.swing.toward[1] === 'y')).map(item => item.id).sort();
  expect(horizontal).toEqual(['barrier-gate-1-arm', 'door-drawbridge-1-bridge', 'door-key-1-lid', 'hatch-tilt-1-door']);
});

it('sas : les deux portes ne sont jamais ouvertes ensemble', () => {
  const world = new World(room);
  expect(through(world, -5, -2)).toBe(false);
  expect(press(world, 'door-airlock-1-call-out')).toBe(true);
  expect(world.active('door-airlock-1-outer')).toBe(true);
  // R-01 drives into the chamber; the inner door refuses while the outer one is open.
  world.player.splice(0, 3, -5, 0, -1.2);
  for (let i = 0; i < 60 && world.player[2] > -2.9; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeLessThan(-2.6);
  expect(take(world, 'door-airlock-1-chamber-in', -4.85, -3.15)).toBe(true);
  expect(world.active('door-airlock-1-inner')).toBe(false);
  // Six seconds later both buttons have run out; called again, the inner door opens alone.
  settle(world, 6.5);
  expect(world.active('door-airlock-1-outer')).toBe(false);
  expect(take(world, 'door-airlock-1-chamber-in', -4.85, -3.15)).toBe(true);
  expect(world.active('door-airlock-1-inner')).toBe(true);
  expect(world.active('door-airlock-1-outer')).toBe(false);
  expect(world.active('door-airlock-1-cycle')).toBe(false);
  world.player.splice(0, 3, -5, 0, -2.9);
  for (let i = 0; i < 60 && world.player[2] > -4.2; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeLessThan(-4.2);
});

it('rangée nord : ascenseur, herse au volant, barrière, pont-levis, cellule photoélectrique', () => {
  const world = new World(room);
  // Lift doors: both leaves part on a call.
  expect(through(world, -3, -2)).toBe(false);
  expect(press(world, 'door-elevator-1-front')).toBe(true);
  expect(world.active('door-elevator-1-leaf-left') && world.active('door-elevator-1-leaf-right')).toBe(true);
  expect(world.active('door-elevator-1-lantern')).toBe(true);
  expect(through(world, -3, -2)).toBe(true);
  // Portcullis: up at the fourth notch of the wheel only.
  expect(through(world, -1, -2)).toBe(false);
  for (const notch of [2, 3]) {
    expect(press(world, 'door-portcullis-1-wheel')).toBe(true);
    expect(world.active('door-portcullis-1-gate'), `cran ${notch}`).toBe(false);
  }
  expect(press(world, 'door-portcullis-1-wheel')).toBe(true);
  expect(world.active('door-portcullis-1-gate')).toBe(true);
  expect(through(world, -1, -2)).toBe(true);
  // Barrier: the boom bars R-01, lifts on the button, and stands upright out of the way.
  expect(through(world, 1.2, -2)).toBe(false);
  expect(press(world, 'barrier-gate-1-front')).toBe(true);
  expect(world.active('barrier-gate-1-post')).toBe(true);
  expect(through(world, 1.2, -2)).toBe(true);
  // Drawbridge: the lever lowers it into the hall, R-01 drives over it.
  expect(through(world, 3, -2)).toBe(false);
  expect(press(world, 'door-drawbridge-1-lever')).toBe(true);
  expect(world.active('door-drawbridge-1-bridge')).toBe(true);
  expect(through(world, 3, -2)).toBe(true);
  // Photocell: R-01's lamp on the cell opens the door, which then stays open.
  expect(through(world, 5, -2)).toBe(false);
  reach(world, 'door-photocell-1-cell', 0.8);
  settle(world, 0.2);
  expect(world.active('door-photocell-1-door')).toBe(false);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  settle(world, 0.2);
  expect(world.active('door-photocell-1-cell')).toBe(true);
  world.apply({ type: 'lamp' });
  settle(world, 0.2);
  expect(world.active('door-photocell-1-door')).toBe(true);
  expect(through(world, 5, -2)).toBe(true);
});

it('rangée sud : trappe basculante, fusible, clé sous trappe, ordre des boutons, caisse, scanner', () => {
  const world = new World(room);
  // Tilting hatch: R-01 drives under it once it has swung up.
  expect(through(world, -5, 2)).toBe(false);
  expect(press(world, 'hatch-tilt-1-front')).toBe(true);
  expect(through(world, -5, 2)).toBe(true);
  // Fuse: picked up from the floor, put in the box.
  expect(through(world, -3, 2)).toBe(false);
  expect(press(world, 'door-fuse-1-box')).toBe(false);
  const [fx, , fz] = entity('door-fuse-1-fuse').position;
  expect(take(world, 'door-fuse-1-fuse', fx, fz - 0.5)).toBe(true);
  expect(press(world, 'door-fuse-1-box')).toBe(true);
  expect(world.active('door-fuse-1-door')).toBe(true);
  expect(through(world, -3, 2)).toBe(true);
  // Key: out of reach under the closed lid; the switch opens the floor cache.
  const [kx, , kz] = entity('door-key-1-key').position;
  expect(take(world, 'door-key-1-key', kx, kz - 0.55)).toBe(false);
  expect(press(world, 'door-key-1-lid-switch')).toBe(true);
  expect(world.active('door-key-1-lid')).toBe(true);
  expect(take(world, 'door-key-1-key', kx, kz - 0.55)).toBe(true);
  expect(through(world, -1.2, 2)).toBe(false);
  expect(press(world, 'door-key-1-lock')).toBe(true);
  expect(through(world, -1.2, 2)).toBe(true);
  // Buttons in the noted order, 3 then 1 then 2; a wrong order does nothing.
  const push = (n: number) => { expect(press(world, `door-pattern-1-b${n}`)).toBe(true); settle(world, 0.7); };
  [1, 2, 3].forEach(push);
  expect(world.active('door-pattern-1-door')).toBe(false);
  [3, 1, 2].forEach(push);
  expect(world.active('door-pattern-1-door')).toBe(true);
  expect(through(world, 1, 2)).toBe(true);
  // Crate: pushed four times (E, 25 cm each) onto the weighing plate, it opens the door.
  expect(through(world, 3, 2)).toBe(false);
  const crate = entity('door-crate-1-crate');
  expect(world.active('door-crate-1-plate')).toBe(false);
  for (let k = 0; k < 4; k++) {
    const [cx, , cz] = world.position(crate);
    expect(take(world, crate.id, cx, cz - 0.5)).toBe(true);
  }
  expect(world.active('door-crate-1-plate')).toBe(true);
  expect(world.active('door-crate-1-door')).toBe(true);
  expect(through(world, 3, 2)).toBe(true);
  // Scanner: R-01 looks at the camera, the door opens and stays open.
  expect(through(world, 5, 2)).toBe(false);
  const [sx, , sz] = entity('door-scanner-1-scanner').position;
  world.player.splice(0, 3, sx, 0, sz - 0.9);
  world.heading = Math.PI;
  settle(world, 0.2);
  expect(world.active('door-scanner-1-door')).toBe(true);
  expect(through(world, 5, 2)).toBe(true);
});

it('chaque prefab de la deuxième série fonctionne seul, et tourné d’un demi-tour', () => {
  const shell = () => ({ ...createClosedRoom('p', 'Prefab', { width: 6, depth: 6, height: 2.4 }), spawn: [0, 0, 1.6] as Entity['position'] });
  for (const key of Object.keys(doorPrefabs2)) {
    for (const turned of [false, true]) {
      const world = new World(insertPrefab(shell(), key, [0, 0, 0], turned ? turnedPrefab(doorPrefabs2[key]!) : undefined));
      expect(world.room.entities.some(item => item.mechanism?.type === 'door'), key).toBe(true);
    }
  }
});

it('un prefab retourné retourne aussi les boîtes de collision de ses décors', async () => {
  const { prefabLibrary } = await import('../src/content/prefabs');
  const safe = prefabLibrary['model-safe']!;
  const body = (prefab: typeof safe) => prefab.entities.find(item => item.id === 'body')!;
  // The back wall of the caisson (z 0 to 0.1) moves to the front of the turned box (z 0.9 to 1).
  expect(body(safe).colliders![0]).toEqual({ min: [0, 0, 0], max: [1, 1, 0.1] });
  const back = body(turnedPrefab(safe)).colliders![0]!;
  expect(back.min[2]).toBeCloseTo(0.9, 9);
  expect(back.max[2]).toBeCloseTo(1, 9);
  // Played in a room: tests/demo-coffre.test.ts takes the card from a turned safe.
});
