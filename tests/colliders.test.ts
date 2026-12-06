import { expect, test } from 'vitest';
import { kitColliders } from '../src/content/asset-kit';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { rotateEntity } from '../src/content/room-edit';
import { collisionBodies } from '../src/content/collision-bodies';
import { World } from '../src/runtime/world';

const table = (overrides: Partial<Entity> = {}): Entity => ({
  id: 'table', label: 'Table', position: [0, 0.375, -0.6], size: [1.2, 0.75, 0.7], color: '#8a6a4a', solid: true, model: 'table',
  colliders: kitColliders('table', [1.2, 0.75, 0.7]), ...overrides,
});

function roomWith(...entities: Entity[]) {
  const shell = createClosedRoom('under', 'Sous la table', { width: 4, depth: 4, height: 2.5 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 0.8], entities: [...shell.entities, ...entities] });
}

/** Drives straight ahead (towards -Z) for `seconds` and returns the reached z. */
function driveForward(world: World, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 30) world.drive(1, 0, 1 / 30);
  return world.player[2];
}

test('R-01 passe sous une table à pieds, mais pas sous la même table pleine', () => {
  const open = new World(roomWith(table()));
  expect(driveForward(open, 2.5)).toBeLessThan(-0.9);
  const solid = new World(roomWith(table({ colliders: undefined })));
  expect(driveForward(solid, 2.5)).toBeGreaterThan(-0.3);
});

test('les pieds de la table restent des obstacles, et le plateau arrête un rayon', () => {
  // Spawn in line with a leg: the robot stops against it.
  const world = new World({ ...roomWith(table()), spawn: [0.55, 0, 0.8] });
  expect(driveForward(world, 2.5)).toBeGreaterThan(-0.35);
  const top = world.obstruction([0, 1.2, -0.6], [0, 0.2, -0.6]);
  expect(top).toBeGreaterThan(0.4);
  expect(top).toBeLessThan(0.6);
  // Under the top, a horizontal ray between the legs is free.
  expect(world.obstruction([-1, 0.3, -0.6], [1, 0.3, -0.6])).toBe(1);
});

test('les colliders suivent la taille et les quarts de tour de l’objet', () => {
  const bodies = collisionBodies([table()]);
  expect(bodies).toHaveLength(5);
  for (const body of bodies) {
    for (let axis = 0; axis < 3; axis++) {
      expect(body.position[axis]! - body.size[axis]! / 2).toBeGreaterThanOrEqual(table().position[axis]! - table().size[axis]! / 2 - 1e-9);
      expect(body.position[axis]! + body.size[axis]! / 2).toBeLessThanOrEqual(table().position[axis]! + table().size[axis]! / 2 + 1e-9);
    }
  }
  const chair: Entity = { id: 'chair', label: 'Chaise', position: [0, 0.425, 0], size: [0.45, 0.85, 0.45], color: '#555555', solid: true,
    model: 'chair', colliders: kitColliders('chair', [0.45, 0.85, 0.45]) };
  const turned = rotateEntity(chair, 1);
  // The back (+Z) turns to +X with the visual.
  const back = collisionBodies([turned]).find(body => body.size[1] > 0.3 && body.position[1] > 0.5)!;
  expect(back.position[0]).toBeGreaterThan(0.15);
  expect(rotateEntity(chair, 4)).toEqual(chair);
});

test('le schéma réserve les colliders aux décors fixes et refuse une boîte vide', () => {
  const base = roomWith();
  const bad = (entity: Entity) => roomSchema.safeParse({ ...base, entities: [...base.entities, entity] }).success;
  expect(bad(table())).toBe(true);
  expect(bad(table({ solid: false }))).toBe(false);
  expect(bad(table({ mechanism: { type: 'lamp' } } as Partial<Entity>))).toBe(false);
  expect(bad(table({ colliders: [{ min: [0, 0.5, 0], max: [1, 0.5, 1] }] }))).toBe(false);
});
