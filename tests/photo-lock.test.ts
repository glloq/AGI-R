import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { clampThrow, firstPhotoSurface, photoFrame, PROJECTOR_THROW, projectedImageSize, projectedPhotoWidth, projectorConeAngle, robotSight } from '../src/runtime/photo-sight';
import { World } from '../src/runtime/world';

function fixture() {
  return insertPrefab(
    { ...createClosedRoom('photo-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'photo-lock', [0, 0, 0],
  );
}

const look = (world: World) => {
  const { eye, direction } = robotSight(world, { height: 0, yaw: 0, pitch: 0 });
  return firstPhotoSurface(world, eye, direction)?.entity;
};

it('reconnaît l’indice visé puis n’ouvre la porte qu’avec son code', () => {
  const world = new World(fixture());
  const clue = look(world)?.mechanism;
  expect(clue?.type).toBe('photo-clue');
  world.heading = -Math.PI / 2;
  const reader = look(world)!;
  expect(reader.id).toBe('photo-lock-1-reader');
  expect(world.readPhoto(reader, 'mauvais-indice')).toBe(false);
  expect(world.active('photo-lock-1-door')).toBe(false);
  expect(world.readPhoto(reader, clue?.type === 'photo-clue' ? clue.code : '')).toBe(true);
  expect(world.active('photo-lock-1-door')).toBe(true);
});

it('identifie le premier obstacle à la place d’un indice masqué', () => {
  const room = fixture();
  const world = new World({ ...room, entities: [...room.entities, {
    id: 'obstacle', label: 'Écran opaque', size: [0.5, 0.7, 0.12], position: [0, 0.35, 0], solid: true, color: '#000000',
  }] });
  expect(look(world)?.id).toBe('obstacle');
});

it('exige le bon angle de grille même lorsque la photo contient le bon indice', () => {
  const room = insertPrefab(
    { ...createClosedRoom('moire-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'moire', [0, 0, 0],
  );
  const world = new World(room);
  world.heading = -Math.PI / 2;
  const reader = look(world)!;
  expect(world.readPhoto(reader, 'moire-panel')).toBe(false);
  expect(world.interact('moire-1-crank')).toBe(true);
  expect(world.photoAngle(reader)).toBeCloseTo(Math.PI / 8);
  expect(world.readPhoto(reader, 'mauvais-indice')).toBe(false);
  expect(world.readPhoto(reader, 'moire-panel')).toBe(true);
  expect(world.active('moire-1-door')).toBe(true);
});

it('recule dans le référentiel du robot sans changer son cap', () => {
  const world = new World(fixture());
  world.step(1, 0, 1 / 30);
  const heading = world.heading;
  const [x, , z] = world.player;
  world.drive(-1, 0, 1 / 30);
  expect(world.heading).toBe(heading);
  expect(world.player[0]).toBeLessThan(x);
  expect(world.player[2]).toBeCloseTo(z);
  world.drive(-1, 1, 1 / 30);
  expect(world.heading).toBeCloseTo(heading - 6 / 30 ** 2);
  expect(world.player[2]).toBeLessThan(z);
});

it('agrandit la projection proportionnellement à la distance de la face visée', () => {
  const world = new World(fixture());
  const near = firstPhotoSurface(world, [0, 0.3, 0.8], [0, 0, -1])!;
  const far = firstPhotoSurface(world, [0, 0.3, 1.4], [0, 0, -1])!;
  expect(far.entity.id).toBe(near.entity.id);
  expect(far.distance - near.distance).toBeCloseTo(0.6);
  expect(projectedPhotoWidth(0.75, 16 / 9, 4, 2)).toBeCloseTo(0.5);
  expect(projectedPhotoWidth(1.5, 16 / 9, 4, 2)).toBeCloseTo(1);
});

it('ajuste la projection à la largeur et à la hauteur disponibles sans déformer la photo', () => {
  expect(projectedPhotoWidth(3, 16 / 9, 0.8, 2)).toBeCloseTo(0.8);
  expect(projectedPhotoWidth(3, 16 / 9, 4, 0.45)).toBeCloseTo(0.8);
  expect(projectedPhotoWidth(3, 9 / 16, 4, 0.8)).toBeCloseTo(0.45);
  expect(projectedPhotoWidth(3, 16 / 9, 0, 2)).toBe(0);
});

it('le projecteur a une focale fixe : deux fois plus loin, une image deux fois plus grande, sans limite de surface', () => {
  const near = projectedImageSize(1, 16 / 9);
  const far = projectedImageSize(2, 16 / 9);
  expect(far.width).toBeCloseTo(2 * near.width, 9);
  expect(far.height).toBeCloseTo(2 * near.height, 9);
  expect(near.width / near.height).toBeCloseTo(16 / 9, 9);
  expect(projectedImageSize(3, 16 / 9).width).toBeCloseTo(2, 9);
  // The cone passes through the picture corners: nothing of the photo is cut, nothing extra is lit.
  const angle = projectorConeAngle(16 / 9);
  expect(Math.tan(angle)).toBeCloseTo(Math.hypot(near.width / 2, near.height / 2), 9);
});

it('le cadre photo garde la partie centrale 4:3 de la vue', () => {
  const wide = photoFrame(1600, 900);
  expect(wide.height).toBeCloseTo(720, 6);
  expect(wide.width / wide.height).toBeCloseTo(4 / 3, 9);
  expect(wide.x).toBeCloseTo((1600 - wide.width) / 2, 9);
  const tall = photoFrame(600, 1000);
  expect(tall.width).toBeCloseTo(480, 6);
  expect(tall.y).toBeCloseTo((1000 - 360) / 2, 9);
});

it('l’angle de projection réglable agrandit ou réduit l’image à distance égale', () => {
  const normal = projectedImageSize(3, 4 / 3);
  const wide = projectedImageSize(3, 4 / 3, clampThrow(PROJECTOR_THROW.default / PROJECTOR_THROW.step));
  expect(wide.width).toBeGreaterThan(normal.width);
  expect(projectorConeAngle(4 / 3, 0.8)).toBeGreaterThan(projectorConeAngle(4 / 3));
  expect(clampThrow(0.1)).toBe(PROJECTOR_THROW.min);
  expect(clampThrow(9)).toBe(PROJECTOR_THROW.max);
  // On a reader, a wider angle still never leaves its face.
  expect(projectedPhotoWidth(3, 4 / 3, 0.8, 2, 0.6)).toBeCloseTo(0.8, 9);
});
