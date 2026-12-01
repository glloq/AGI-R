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

it('séparateur : à 45°, les deux détecteurs reçoivent chacun une moitié du laser', async () => {
  const { beamSplitterRoom } = await import('../src/content/lens-scenes');
  const world = new World(beamSplitterRoom());
  world.player.splice(0, 3, 0.35, 0, 1.05);
  world.interact('laser-switch');
  world.player.splice(0, 3, 0.6, 0, 1.0);
  expect(world.active('receiver-a')).toBe(true);
  expect(world.active('receiver-b')).toBe(false);
  world.apply({ type: 'set-step', entity: 'lever', index: 1 });
  expect(world.active('receiver-a')).toBe(true);
  expect(world.active('receiver-b')).toBe(true);
  expect(world.active('door')).toBe(true);
  // Two branches, each with half of the light.
  const ends = world.opticalResult.ends.filter(item => item.end.reason === 'received');
  expect(ends).toHaveLength(2);
  expect(world.opticalResult.segments.filter(segment => segment.intensity === 0.5)).not.toHaveLength(0);
});

it('prisme : les couleurs se séparent, rouge et bleu atteignent leurs détecteurs', async () => {
  const { opticalPrismRoom } = await import('../src/content/lens-scenes');
  const world = new World(opticalPrismRoom());
  world.player.splice(0, 3, 0.35, 0, 1.05);
  world.interact('laser-switch');
  world.player.splice(0, 3, 0.6, 0, 1.0);
  expect(world.active('door')).toBe(false);
  world.apply({ type: 'set-step', entity: 'lever', index: 1 });
  expect(world.active('red')).toBe(true);
  expect(world.active('blue')).toBe(true);
  expect(world.active('door')).toBe(true);
  // Three colours, a single channel each.
  const colours = world.opticalResult.segments.slice(1).map(segment => segment.rgb.join(''));
  expect(new Set(colours)).toEqual(new Set(['100', '010', '001']));
});

it('les branches restent bornées : jamais plus de 8 par source', async () => {
  const { opticalScene } = await import('../src/runtime/optics/elements');
  const { traceOptics, OPTICAL_LIMITS } = await import('../src/runtime/optics/trace');
  // A laser bouncing between two splitters facing each other.
  const part = (id: string, z: number, mechanism: unknown) => ({ id, label: id, position: [0, 0.5, z], size: [0.3, 0.3, 0.02], color: '#fff', solid: false, mechanism }) as never;
  const entities = [
    part('laser', 1, { type: 'projector', radians: 0, range: 20, controlled: false }),
    part('a', 0, { type: 'splitter', axis: 'y', reflect: 0.5 }),
    part('b', -0.5, { type: 'splitter', axis: 'y', reflect: 0.5 }),
  ];
  const { elements, sources } = opticalScene(entities, () => 0, entity => (entity as { position: [number, number, number] }).position);
  const result = traceOptics(elements, sources);
  expect(result.ends.length).toBeLessThanOrEqual(OPTICAL_LIMITS.branches);
  expect(result.segments.length).toBeLessThan(60);
});
