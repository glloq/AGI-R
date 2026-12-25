import { expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { opticalScene } from '../src/runtime/optics/elements';
import { clipPolygon, followRay, insidePolygon, lights, photoProjections, PHOTO_LIMITS, projectorFrame, slidePoint, slideRay, type PhotoScene } from '../src/runtime/optics/photo-path';
import { dot } from '../src/runtime/optics/vec';
import { act } from './hands-kit';

const entity = (id: string, position: [number, number, number], size: [number, number, number], mechanism?: Entity['mechanism'], solid = false) =>
  ({ id, label: id, position, size, color: '#ffffff', solid, ...(mechanism ? { mechanism } : {}) }) as Entity;

/** A room seen from above: a wall far to the north, mirrors given as entities with an angle. */
function scene(entities: Entity[], angles: Record<string, number> = {}): PhotoScene {
  const { elements } = opticalScene(entities, id => angles[id] ?? 0, item => item.position);
  return {
    optics: elements.filter(element => element.kind === 'mirror' || element.kind === 'lens') as never,
    bodies: entities,
    position: item => (item as Entity).position,
    clear: () => true,
  };
}

const frame = projectorFrame([0, 0.5, 0], [0, 0, -1], [0, 1, 0], 1.5, 4 / 3);

it('un point de la diapositive part dans sa direction et y revient', () => {
  const ray = slideRay(frame, [0.25, -0.1]);
  const back = slidePoint(frame, [ray[0] * 3, 0.5 + ray[1] * 3, ray[2] * 3])!;
  expect(back[0]).toBeCloseTo(0.25, 9);
  expect(back[1]).toBeCloseTo(-0.1, 9);
  // Picture width at distance d: d / throw (fixed throw ratio).
  const edge = slidePoint(frame, [1, 0.5, -3])!;
  expect(edge[0]).toBeCloseTo(0.5, 9);
});

it('découpe un polygone par un autre et teste l’appartenance', () => {
  const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const slide = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
  const clipped = clipPolygon(square, slide);
  expect(clipped).toHaveLength(4);
  expect(insidePolygon([0.4, 0.4], clipped)).toBe(true);
  expect(insidePolygon([0.6, 0], clipped)).toBe(false);
  expect(clipPolygon([[2, 2], [3, 2], [3, 3]], slide)).toEqual([]);
});

it('un miroir à 45° donne une image du projecteur, retournée, limitée au contour du miroir', () => {
  // Mirror 1.5 m ahead, turned 45° around Y: the light goes to +X (east).
  const mirror = entity('m', [0, 0.5, -1.5], [0.4, 0.4, 0.02], { type: 'mirror', axis: 'y' });
  const room = scene([mirror], { m: Math.PI / 4 });
  const projections = photoProjections(room, frame);
  expect(projections).toHaveLength(2);
  const image = projections[1]!;
  expect(image.via).toEqual(['m']);
  expect(image.mirrored).toBe(true);
  expect(image.intensity).toBeCloseTo(PHOTO_LIMITS.reflectance, 9);
  // The image stands behind the mirror, at the same distance, looking east.
  expect(image.origin[0]).toBeCloseTo(-1.5, 9);
  expect(image.origin[2]).toBeCloseTo(-1.5, 9);
  expect(image.forward[0]).toBeCloseTo(1, 9);
  // Its light is the mirror outline only, and only in front of the mirror.
  expect(image.clip!.length).toBeGreaterThanOrEqual(4);
  expect(insidePolygon([0, 0], image.clip!)).toBe(true);
  expect(insidePolygon([0.45, 0], image.clip!)).toBe(false);
  expect(dot(image.plane!.normal, frame.origin) + image.plane!.offset).toBeGreaterThan(0);
  // A point east of the mirror is lit by the image, a point behind the mirror is not.
  expect(lights(room, image, [1, 0.5, -1.5])).toBeDefined();
  expect(lights(room, image, [-1, 0.5, -1.5])).toBeUndefined();
  // The centre of the picture: reflected east, it lights the east wall.
  const wall = entity('east-wall', [2, 1, -1.5], [0.2, 2, 4], undefined, true);
  const withWall = scene([mirror, wall], { m: Math.PI / 4 });
  const ray = followRay(withWall, frame.origin, frame.forward);
  expect(ray.via).toEqual(['m']);
  expect(ray.hit?.entity).toBe('east-wall');
  expect(ray.hit!.distance).toBeCloseTo(1.5 + 1.9, 6);
});

it('deux miroirs successifs : deux images, et pas plus que la limite', () => {
  const first = entity('a', [0, 0.5, -1.5], [0.5, 0.5, 0.02], { type: 'mirror', axis: 'y' });
  const second = entity('b', [1.5, 0.5, -1.5], [0.5, 0.5, 0.02], { type: 'mirror', axis: 'y' });
  const third = entity('c', [1.5, 0.5, 0], [0.5, 0.5, 0.02], { type: 'mirror', axis: 'y' });
  const room = scene([first, second, third], { a: Math.PI / 4, b: -Math.PI / 4, c: Math.PI / 4 });
  const projections = photoProjections(room, frame);
  expect(projections.map(item => item.via.join('>'))).toEqual(['', 'a', 'a>b']);
  // Two reflections: the image is the right way round again.
  expect(projections[2]!.mirrored).toBe(false);
  expect(projections[2]!.forward[2]).toBeCloseTo(1, 9);
  expect(followRay(room, frame.origin, frame.forward).via).toEqual(['a', 'b']);
});

it('un miroir hors de l’image ou masqué ne renvoie rien', () => {
  const aside = entity('m', [2, 0.5, -1.5], [0.4, 0.4, 0.02], { type: 'mirror', axis: 'y' });
  expect(photoProjections(scene([aside], { m: Math.PI / 4 }), frame)).toHaveLength(1);
  const ahead = entity('m', [0, 0.5, -1.5], [0.4, 0.4, 0.02], { type: 'mirror', axis: 'y' });
  const hidden = { ...scene([ahead], { m: Math.PI / 4 }), clear: () => false };
  expect(photoProjections(hidden, frame)).toHaveLength(1);
});

it('scènes O2 : la photo passe par le miroir jusqu’au lecteur caché, puis par deux miroirs jusqu’au capteur', async () => {
  const { photoMirrorRoom, photoDoubleMirrorRoom } = await import('./fixtures/scenes/photo-optics-scenes');
  const { World } = await import('../src/runtime/world');
  const content = (code?: string) => ({ ...(code ? { code } : {}), images: [], throwRatio: 1.5, aspect: 4 / 3 });
  // One mirror: wrong detent, then the right one opens the door.
  const single = new World(photoMirrorRoom());
  single.apply({ type: 'photo', content: content('cyan-mirror') });
  single.apply({ type: 'projector', on: true });
  single.heading = 0;
  single.step(0, 0, 1 / 30);
  expect(single.active('door')).toBe(false);
  expect(single.projections.map(item => item.via.join('>'))).toEqual(['', 'mirror']);
  expect(act(single, { type: 'set-step', entity: 'lever', index: 1 })).toBe(true);
  single.step(0, 0, 1 / 30);
  expect(single.active('door')).toBe(true);
  // Two mirrors: the sensor sees the projector only once mirror B is set.
  const double = new World(photoDoubleMirrorRoom());
  double.apply({ type: 'photo', content: content() });
  double.heading = 0;
  double.step(0, 0, 1 / 30);
  expect(double.active('sensor')).toBe(false);
  act(double, { type: 'set-step', entity: 'lever', index: 1 });
  double.step(0, 0, 1 / 30);
  expect(double.active('sensor')).toBe(false);
  double.apply({ type: 'projector', on: true });
  double.step(0, 0, 1 / 30);
  expect(double.projections.map(item => item.via.join('>'))).toEqual(['', 'mirror-a', 'mirror-a>mirror-b']);
  expect(double.active('sensor')).toBe(true);
  expect(double.active('door')).toBe(true);
  // A wide projection also catches mirror B at its edge: the chain through A still wins.
  const wide = new World(photoDoubleMirrorRoom());
  wide.apply({ type: 'photo', content: { ...content(), throwRatio: 0.96 } });
  act(wide, { type: 'set-step', entity: 'lever', index: 1 });
  wide.apply({ type: 'projector', on: true });
  wide.heading = 0.06;
  wide.step(0, 0, 1 / 30);
  expect(wide.projections.map(item => item.via.join('>'))).toEqual(['', 'mirror-a', 'mirror-a>mirror-b']);
  expect(wide.active('sensor')).toBe(true);
});

it('combinaison : photo, miroir puis filtre rouge jusqu’au capteur rouge', async () => {
  const { opticalCombinationRoom } = await import('./fixtures/scenes/photo-optics-scenes');
  const { World } = await import('../src/runtime/world');
  const world = new World(opticalCombinationRoom());
  world.apply({ type: 'photo', content: { images: [], throwRatio: 0.96, aspect: 4 / 3 } });
  world.apply({ type: 'projector', on: true });
  world.heading = 0;
  world.step(0, 0, 1 / 30);
  expect(world.active('sensor')).toBe(false);
  act(world, { type: 'set-step', entity: 'lever', index: 1 });
  world.step(0, 0, 1 / 30);
  expect(world.projections.map(item => item.via.join('>'))).toEqual(['', 'mirror', 'mirror>filter']);
  expect(world.projections[2]!.tint).toEqual([1, 0, 0]);
  expect(world.active('sensor')).toBe(true);
  expect(world.active('door')).toBe(true);
});

it('un élément caché derrière un miroir plus proche ne reçoit pas la lumière de la même source', () => {
  const near = entity('near', [0, 0.5, -1.5], [0.6, 0.6, 0.02], { type: 'mirror', axis: 'y' });
  const far = entity('far', [0, 0.5, -2.5], [0.4, 0.4, 0.02], { type: 'mirror', axis: 'y' });
  const room = scene([near, far], { near: 0.3, far: 0 });
  expect(photoProjections(room, frame).map(item => item.via.join('>'))).not.toContain('far');
});

it('salle « Photo : miroirs » : la chaîne A → B n’est pas détournée vers le miroir de la station voisine', async () => {
  const { presentationRoom } = await import('./fixtures/scenes/presentation-maps');
  const { World } = await import('../src/runtime/world');
  const room = await presentationRoom('photoMirrors', 'photo-double-mirror');
  for (const heading of [0, 0.03, -0.03]) {
    const world = new World(room);
    world.apply({ type: 'photo', content: { images: [], throwRatio: 0.96, aspect: 4 / 3 } });
    world.player.splice(0, 3, world.player[0] + 0.5, 0, world.player[2] - 0.6);
    act(world, { type: 'set-step', entity: 'photo-double-mirror-1-lever', index: 1 });
    world.player.splice(0, 3, ...room.spawn);
    world.apply({ type: 'projector', on: true });
    world.heading = heading;
    world.step(0, 0, 1 / 30);
    expect(world.projections.map(item => item.via.join('>'))).toEqual(['', 'photo-double-mirror-1-mirror-a', 'photo-double-mirror-1-mirror-a>photo-double-mirror-1-mirror-b']);
    expect(world.active('photo-double-mirror-1-sensor')).toBe(true);
  }
});
