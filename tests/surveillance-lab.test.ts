import { expect, it } from 'vitest';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { turnedPrefab } from '../src/content/door-prefabs';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { surveillancePrefabs } from '../src/content/surveillance-prefabs';
import { surveillanceRoom } from '../src/content/surveillance-lab';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const room = surveillanceRoom();
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
/** Drives R-01 to (x, z); returns false if it gets stuck. `watch` is called every tick. */
const drive = (world: World, x: number, z: number, watch: () => void = () => {}) => {
  for (let i = 0; i < 300; i++) {
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    if (Math.hypot(dx, dz) < 0.05) return true;
    world.step(dx, dz, Math.min(1 / 30, Math.hypot(dx, dz) / 1.3));
    watch();
  }
  return false;
};
/** R-01 in front of a control on the north wall's front face, facing it, then E. */
const press = (world: World, id: string, gap = 0.62) => {
  const [x, , z] = entity(id).position;
  world.player.splice(0, 3, x, 0, z + gap);
  world.heading = 0;
  return use(world, id);
};
const behind = (world: World) => world.player[2] < -2.2;

it('chaque caméra, support et imprimante porte un modèle prévu pour sa mécanique', () => {
  const modelled = room.entities.filter(item => item.model !== undefined && item.mechanism !== undefined && !item.backstage);
  for (const item of modelled) expect(kitAssetFits(kitAssetFor(item), item.mechanism!.type), item.id).toBe(true);
  expect(room.entities.filter(item => item.mechanism?.type === 'security-camera')).toHaveLength(2);
});

it('couloir surveillé : vu en approchant, R-01 déclenche l’alarme et la porte reste fermée', () => {
  const world = new World(room);
  // Wait for the camera to look at the doorway, then drive straight at it.
  while (world.cameraPose('camera-corridor-1-camera')!.aim < 0.4) world.step(0, 0, 1 / 30);
  world.player.splice(0, 3, -3, 0, 1.5);
  drive(world, -3, -0.8);
  expect(world.active('camera-corridor-1-alarm')).toBe(true);
  expect(world.active('camera-corridor-1-siren')).toBe(true);
  expect(press(world, 'camera-corridor-1-front')).toBe(true);
  expect(world.active('camera-corridor-1-door')).toBe(false);
});

it('couloir surveillé : en passant quand la caméra regarde ailleurs, R-01 n’est jamais vu', () => {
  const world = new World(room);
  const camera = 'camera-corridor-1-camera';
  world.player.splice(0, 3, -1, 0, 2);
  // From the waiting place the camera never sees R-01, whatever its aim.
  let seen = false;
  const watch = () => { seen ||= world.active(camera); };
  for (let i = 0; i < 300; i++) { world.step(0, 0, 1 / 30); watch(); }
  expect(seen).toBe(false);
  // Go as soon as the head swings back past the middle towards the west.
  while (!(world.cameraPose(camera)!.aim <= 0 && world.snapshot().cameras![camera]!.turn === -1)) world.step(0, 0, 1 / 30);
  expect(drive(world, -2.25, -0.8, watch)).toBe(true);
  expect(press(world, 'camera-corridor-1-front')).toBe(true);
  expect(world.active('camera-corridor-1-door')).toBe(true);
  expect(drive(world, -3, -0.8, watch)).toBe(true);
  expect(drive(world, -3, -2.4, watch)).toBe(true);
  expect(seen).toBe(false);
  expect(behind(world)).toBe(true);
});

it('caméra fixe : la porte ne s’ouvre pas sous son regard, puis s’ouvre une fois le disjoncteur coupé', () => {
  const world = new World(room);
  world.player.splice(0, 3, 0, 0, 1);
  drive(world, 0, -0.7);
  expect(world.active('camera-breaker-1-presence')).toBe(true);
  expect(world.active('camera-breaker-1-alarm')).toBe(true);
  expect(world.active('camera-breaker-1-door')).toBe(false);
  expect(drive(world, 0, -2.4)).toBe(false);
  // The breaker, behind the camera, is reached out of its sight.
  const fresh = new World(room);
  let seen = false;
  fresh.player.splice(0, 3, 0.9, 0, 2);
  expect(drive(fresh, 0.9, -0.82, () => { seen ||= fresh.active('camera-breaker-1-camera'); })).toBe(true);
  expect(seen).toBe(false);
  // The breaker cuts the camera: the alarm ends after five seconds, then the doorway opens.
  expect(press(world, 'camera-breaker-1-breaker')).toBe(true);
  settle(world, 0.2);
  expect(world.active('camera-breaker-1-camera')).toBe(false);
  settle(world, 5.5);
  expect(world.active('camera-breaker-1-alarm')).toBe(false);
  world.player.splice(0, 3, 0, 0, 0.5);
  expect(drive(world, 0, -2.4)).toBe(true);
});

it('imprimante : le bouton imprime le code, qui ouvre la porte au digicode', () => {
  const world = new World(room);
  const sheet = entity('printer-code-1-sheet');
  expect(world.visible(sheet)).toBe(false);
  expect(world.apply({ type: 'answer', entity: 'printer-code-1-keypad', text: '0000' })).not.toBe('accepted');
  expect(press(world, 'printer-code-1-print', 0.45)).toBe(true);
  settle(world, 1.5);
  expect(world.visible(sheet)).toBe(false);
  expect(world.printProgress('printer-code-1-printer')).toBeGreaterThan(0.4);
  settle(world, 1.7);
  expect(world.visible(sheet)).toBe(true);
  expect(world.active('printer-code-1-printer')).toBe(true);
  // The sheet lies on the floor in front of the printer, where R-01 can read it.
  expect(sheet.position[1]).toBeLessThan(0.01);
  const [kx, , kz] = entity('printer-code-1-keypad').position;
  world.player.splice(0, 3, kx, 0, kz + 0.6);
  world.heading = 0;
  expect(world.apply({ type: 'answer', entity: 'printer-code-1-keypad', text: '2718' })).toBe('accepted');
  expect(world.active('printer-code-1-door')).toBe(true);
  world.player.splice(0, 3, 3, 0, 0.3);
  expect(drive(world, 3, -2.4)).toBe(true);
});

it('chaque prefab de surveillance fonctionne seul, et tourné d’un demi-tour', () => {
  const shell = () => ({ ...createClosedRoom('p', 'Prefab', { width: 6, depth: 6, height: 2.6 }), spawn: [0, 0, 1.6] as Entity['position'] });
  for (const key of Object.keys(surveillancePrefabs)) {
    for (const turned of [false, true]) {
      const world = new World(insertPrefab(shell(), key, [0, 0, 0], turned ? turnedPrefab(surveillancePrefabs[key]!) : undefined));
      settle(world, 0.5);
      expect(world.room.entities.some(item => item.mechanism?.type === 'door'), key).toBe(true);
    }
  }
});
