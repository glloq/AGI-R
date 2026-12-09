import { expect, test } from 'vitest';
import { bakeEntity } from '../src/apps/collision-geometry';
import { kitColliders } from '../src/content/asset-kit';
import { meshKind, meshSettings } from '../src/content/mesh-config';
import { meshConfigRoom, TABLE_PRECISE } from './fixtures/scenes/mesh-config-lab';
import { World } from '../src/runtime/world';

const room = meshConfigRoom();
const byId = (id: string) => room.entities.find(entity => entity.id === id)!;

test('scène Config Mesh : un objet de chaque type, boîtes identiques à la cuisson de l’éditeur', () => {
  expect(['table', 'desk', 'plant', 'zone'].map(id => meshKind(byId(id)))).toEqual(['geometric', 'simple', 'visual', 'trigger']);
  expect(TABLE_PRECISE).toEqual(bakeEntity(byId('table'), 'precise'));
  expect(byId('desk').colliders).toEqual(kitColliders('desk', byId('desk').size));
  expect(meshSettings(byId('crate'), room).physics).toBe(true);
});

test('scène Config Mesh : chaque sous-système ne voit que ce qui le concerne', () => {
  const world = new World(room);
  const ids = (list: readonly { id: string }[]) => new Set(list.map(entity => entity.id));
  const robot = ids(world.layers.robot);
  const camera = ids(world.layers.camera);
  const opaque = ids(world.layers.opaque);
  // Visual and trigger: in no layer, so no test at all.
  for (const id of ['plant', 'zone', 'lamp', 'board']) expect(robot.has(id) || camera.has(id) || opaque.has(id), id).toBe(false);
  expect([robot.has('glass'), camera.has('glass'), opaque.has('glass')]).toEqual([true, true, false]);
  expect([robot.has('ghost'), camera.has('ghost'), opaque.has('ghost')]).toEqual([false, true, true]);
  expect([robot.has('invisible'), opaque.has('invisible')]).toEqual([true, true]);
});

test('scène Config Mesh en jeu : sous la table, à travers le rideau, arrêté par la vitre et le mur invisible', () => {
  const drive = (start: [number, number], seconds: number) => {
    const world = new World(room);
    world.player.splice(0, 3, start[0], 0, start[1]);
    for (let tick = 0; tick < seconds * 30; tick++) world.step(0, -1, 1 / 30);
    return world.player[2]!;
  };
  // The table's box spans z −2.4..−1.6: its baked boxes leave the space under the top free.
  expect(drive([-3, -0.6], 3)).toBeLessThan(-2.6);
  expect(drive([-3, 2.6], 2)).toBeLessThan(1.3);
  expect(drive([0, 2.2], 3)).toBeGreaterThan(0.6);
  expect(drive([3, 2.6], 3)).toBeGreaterThan(1.6);
});
