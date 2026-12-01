import { expect, it } from 'vitest';
import { lensCombinationRoom, lensConvergentRoom, lensCylinderRoom, lensDivergentRoom, mirrorConcaveRoom, mirrorConvexRoom } from '../src/content/lens-scenes';
import { World } from '../src/runtime/world';

/** Switch on the laser, then step the lever: the door opens on `solution`, not before. */
function solve(room: unknown, solution: number) {
  const world = new World(room);
  world.apply({ type: 'set-step', entity: 'laser-switch', index: 0 });
  world.player.splice(0, 3, 0.35, 0, 1.05);
  expect(world.interact('laser-switch')).toBe(true);
  world.player.splice(0, 3, 0.6, 0, 0.9);
  for (let index = 0; index < solution; index++) {
    expect(world.active('door'), `cran ${index}`).toBe(false);
    expect(world.apply({ type: 'set-step', entity: 'lever', index: index + 1 }) || index + 1 === solution).toBe(true);
  }
  world.step(0, 0, 1 / 30);
  return world;
}

it('lentille convergente : le détecteur ne s’allume qu’au foyer', () => {
  const world = solve(lensConvergentRoom(), 1);
  expect(world.active('receiver')).toBe(true);
  expect(world.active('door')).toBe(true);
});

it('lentille divergente : le rayon décentré part vers le détecteur latéral', () => {
  const room = lensDivergentRoom();
  const before = new World(room);
  before.player.splice(0, 3, 0.4, 0, 1.15);
  before.interact('laser-switch');
  expect(before.active('straight')).toBe(true);
  expect(solve(room, 1).active('receiver')).toBe(true);
});

it('miroir concave : le foyer à R/2 allume le détecteur exigeant, au bon cran seulement', () => {
  const world = new World(mirrorConcaveRoom());
  world.player.splice(0, 3, 0.35, 0, 1.05);
  world.interact('laser-switch');
  world.player.splice(0, 3, 0.6, 0, 0.9);
  expect(world.active('receiver')).toBe(false);
  world.apply({ type: 'set-step', entity: 'lever', index: 1 });
  expect(world.active('receiver')).toBe(true);
  world.apply({ type: 'set-step', entity: 'lever', index: 2 });
  expect(world.active('receiver')).toBe(false);
});

it('miroir convexe : seul le miroir bombé envoie le rayon jusqu’au détecteur latéral', () => {
  const room = mirrorConvexRoom();
  const solved = (curvature: number) => [0, 1, 2].some(index => {
    const world = new World({ ...room, entities: room.entities.map(entity => entity.id === 'mirror' ? { ...entity, mechanism: { ...entity.mechanism, curvature } } : entity) });
    world.player.splice(0, 3, 0.35, 0, 1.05);
    world.interact('laser-switch');
    world.player.splice(0, 3, 0.6, 0, 0.9);
    world.apply({ type: 'set-step', entity: 'lever', index });
    return world.active('receiver');
  });
  expect(solved(-0.6)).toBe(true);
  expect(solved(0)).toBe(false);
});

it('deux lentilles : la seconde rend le faisceau parallèle et le détecteur lointain s’allume', () => {
  const world = new World(lensCombinationRoom());
  world.player.splice(0, 3, 0.35, 0, 1.05);
  world.interact('laser-switch');
  world.player.splice(0, 3, 0.6, 0, 0.9);
  expect(world.active('receiver')).toBe(false);
  world.apply({ type: 'set-step', entity: 'lever', index: 1 });
  expect(world.active('receiver')).toBe(true);
});

it.each([1.5, 0.96])('lentille cylindrique : la photo étirée allume les deux côtés, pas le haut (rapport %s)', throwRatio => {
  const world = new World(lensCylinderRoom());
  world.apply({ type: 'photo', content: { images: [], throwRatio, aspect: 4 / 3 } });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
  expect(world.active('left') || world.active('right')).toBe(false);
  world.player.splice(0, 3, 0.4, 0, 0.8);
  expect(world.apply({ type: 'set-step', entity: 'lever', index: 1 })).toBe(true);
  world.player.splice(0, 3, 0, 0, 1.0);
  world.step(0, 0, 1 / 30);
  expect(world.projections.map(item => item.via.join('>'))).toEqual(['', 'lens']);
  expect(world.active('left')).toBe(true);
  expect(world.active('right')).toBe(true);
  expect(world.active('top')).toBe(false);
  expect(world.active('indicator')).toBe(true);
  // Widening the whole picture instead lights the top sensor: the door stays shut.
  const wide = new World(lensCylinderRoom());
  wide.apply({ type: 'photo', content: { images: [], throwRatio: 0.6, aspect: 4 / 3 } });
  wide.apply({ type: 'projector', on: true });
  wide.heading = 0;
  wide.step(0, 0, 1 / 30);
  expect(wide.active('indicator')).toBe(false);
});
