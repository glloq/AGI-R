import { expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { opticalScene } from '../src/runtime/optics/elements';
import { concentration, OPTICAL_LIMITS, traceOptics } from '../src/runtime/optics/trace';
import { photoProjections, projectorFrame, slidePoint, type PhotoScene } from '../src/runtime/optics/photo-path';
import { dot } from '../src/runtime/optics/vec';

const part = (id: string, position: [number, number, number], size: [number, number, number], mechanism: Entity['mechanism'], solid = false) =>
  ({ id, label: id, position, size, color: '#ffffff', solid, mechanism }) as Entity;
const laser = (z = 1, x = 0) => part('laser', [x, 0.5, z], [0.05, 0.05, 0.05], { type: 'projector', radians: 0, range: 6, controlled: false });
const lens = (focal: number, z = 0, extra: Record<string, unknown> = {}) =>
  part('lens', [0, 0.5, z], [0.3, 0.3, 0.02], { type: 'lens', axis: 'y', focal, form: 'spherical', power: 'horizontal', transmission: 1, ...extra } as Entity['mechanism']);
const receiver = (z: number, threshold?: number) =>
  part('receiver', [0, 0.5, z], [0.04, 0.04, 0.04], { type: 'receiver', ...(threshold !== undefined ? { threshold } : {}) } as Entity['mechanism']);

function trace(entities: Entity[], angles: Record<string, number> = {}) {
  const { elements, sources } = opticalScene(entities, id => angles[id] ?? 0, entity => entity.position);
  return traceOptics(elements, sources);
}

it('une lentille convergente concentre le laser à son foyer, pas avant', () => {
  // Source 1 m before a 0.5 m lens: the parallel beam focuses 0.5 m after it.
  expect(trace([laser(), lens(0.5), receiver(-0.5, 8)]).receivers.has('receiver')).toBe(true);
  const early = trace([laser(), lens(0.5), receiver(-0.2, 8)]);
  expect(early.receivers.has('receiver')).toBe(false);
  expect(early.ends[0]!.end.reason).toBe('too-weak');
  // Without a threshold any light counts, as before.
  expect(trace([laser(), lens(0.5), receiver(-0.2)]).receivers.has('receiver')).toBe(true);
  // At most 16 times: the waist bounds the focus (no singularity).
  expect(concentration(1, 0, 0)).toBeCloseTo((OPTICAL_LIMITS.beamRadius / OPTICAL_LIMITS.waist) ** 2, 9);
});

it('un rayon décentré traverse l’axe au foyer ; une lentille divergente l’écarte', () => {
  // A ray 5 cm off the axis, parallel to it.
  const off = trace([laser(1, 0.05), lens(0.5)]);
  const after = off.segments[1]!;
  const slope = (after.end[0] - after.start[0]) / (after.start[2] - after.end[2]);
  expect(slope).toBeCloseTo(-0.1, 3);
  const diverging = trace([laser(1, 0.05), lens(-0.5)]).segments[1]!;
  expect((diverging.end[0] - diverging.start[0]) / (diverging.start[2] - diverging.end[2])).toBeCloseTo(0.1, 3);
  // A diverging lens spreads the beam: less than the source's concentration downstream.
  const spread = trace([laser(), lens(-0.5), receiver(-1, 0.5)]);
  expect(spread.receivers.has('receiver')).toBe(false);
  expect((spread.ends[0]!.end as { concentration: number }).concentration).toBeLessThan(0.2);
});

it('un miroir concave concentre au foyer (R/2), un miroir convexe disperse', () => {
  // Mirror turned 0.3 rad, radius 1 m: the beam comes back 0.6 rad aside, focused 0.5 m away.
  const mirror = (curvature: number) => part('mirror', [0, 0.5, 0], [0.4, 0.4, 0.02], { type: 'mirror', axis: 'y', curvature });
  const focus: [number, number, number] = [0.5 * Math.sin(0.6), 0.5, 0.5 * Math.cos(0.6)];
  const back = part('receiver', focus, [0.04, 0.04, 0.04], { type: 'receiver', threshold: 8 });
  const source = part('laser', [0, 0.5, 2], [0.02, 0.02, 0.02], { type: 'projector', radians: 0, range: 6, controlled: false });
  const angles = { mirror: 0.3 };
  expect(trace([source, mirror(1), back], angles).receivers.has('receiver')).toBe(true);
  expect(trace([source, mirror(-1), back], angles).receivers.has('receiver')).toBe(false);
  // Plane mirror: unchanged width, concentration × reflectance only.
  const plane = trace([source, mirror(0), { ...back, mechanism: { type: 'receiver', threshold: 0.85 } } as Entity], angles);
  expect(plane.receivers.has('receiver')).toBe(true);
});

it('une lentille cylindrique ne concentre que sur un axe', () => {
  const cylinder = trace([laser(), lens(0.5, 0, { form: 'cylindrical', power: 'horizontal' }), receiver(-0.5, 3)]);
  expect(cylinder.receivers.has('receiver')).toBe(true);
  expect(trace([laser(), lens(0.5, 0, { form: 'cylindrical' }), receiver(-0.5, 8)]).receivers.has('receiver')).toBe(false);
});

function photoScene(entities: Entity[]): PhotoScene {
  const { elements } = opticalScene(entities, () => 0, entity => entity.position);
  return { optics: elements.filter(element => ['mirror', 'lens', 'filter', 'splitter', 'prism'].includes(element.kind)) as never, bodies: entities, position: entity => (entity as Entity).position, clear: () => true };
}
const projector = projectorFrame([0, 0.5, 1], [0, 0, -1], [0, 1, 0], 1.5, 4 / 3);

it('la photo à travers une lentille convergente : image réelle retournée au conjugué', () => {
  // Source 1 m before a 0.5 m lens: the image is 1 m after it, same size, upside down.
  const [, image] = photoProjections(photoScene([lens(0.5)]), projector);
  expect(image!.via).toEqual(['lens']);
  expect(image!.origin[2]).toBeCloseTo(-1, 2);
  expect(image!.forward[2]).toBeCloseTo(-1, 6);
  expect(image!.throwRatio).toBeCloseTo(1.5, 2);
  // Turned half a turn (both axes inverted), not mirrored.
  expect(dot(image!.right, projector.right)).toBeCloseTo(-1, 3);
  expect(dot(image!.up, projector.up)).toBeCloseTo(-1, 3);
  expect(image!.mirrored).toBe(false);
  // Its light starts at the lens: nothing before the lens plane.
  expect(dot(image!.plane!.normal, [0, 0.5, 0.5]) + image!.plane!.offset).toBeLessThan(0);
  // A point 2 m past the lens, 10 cm to the right, comes from the left of the slide (inverted).
  expect(slidePoint(image!, [0.1, 0.5, -2])![0]).toBeLessThan(0);
});

it('la photo à travers une lentille divergente : image virtuelle, plus grande', () => {
  const [, image] = photoProjections(photoScene([lens(-0.5)]), projector);
  // 1/s' = 1/f − 1/s = −3: a virtual image 1/3 m before the lens, the picture 3 times wider.
  expect(image!.origin[2]).toBeCloseTo(1 / 3, 2);
  expect(image!.throwRatio).toBeCloseTo(0.5, 2);
  expect(image!.mirrored).toBe(false);
  expect(dot(image!.right, projector.right)).toBeCloseTo(1, 3);
});

it('la photo à travers une lentille cylindrique : étirée sur un seul axe', () => {
  const entities = [lens(-0.5, 0, { form: 'cylindrical', power: 'horizontal' }), part('wall', [0, 1, -1.5], [3, 2, 0.1], undefined, true)];
  const [, image] = photoProjections(photoScene(entities), projector);
  // Wider across, unchanged up: the aspect changes, not the height.
  const height = 1 / (image!.aspect * image!.throwRatio);
  expect(image!.throwRatio).toBeLessThan(1.5);
  expect(height).toBeCloseTo(1 / ((4 / 3) * 1.5), 2);
});

it('la photo à travers un prisme : toute la projection tourne autour du prisme, sans dispersion', () => {
  const prism = part('prism', [0, 0.5, 0], [0.4, 0.4, 0.2], { type: 'prism', axis: 'y', deviation: 0.3, dispersion: 0.1 } as Entity['mechanism']);
  const [, turned] = photoProjections(photoScene([prism]), projector);
  expect(turned!.via).toEqual(['prism']);
  expect(turned!.forward[0]).toBeCloseTo(-Math.sin(0.3), 6);
  expect(turned!.mirrored).toBe(false);
  expect(turned!.tint).toBeUndefined();
  // A splitter: an image like a mirror's, with its share of the light.
  const splitter = part('split', [0, 0.5, 0], [0.4, 0.4, 0.02], { type: 'splitter', axis: 'y', reflect: 0.3 } as Entity['mechanism']);
  const [, back] = photoProjections(photoScene([splitter]), projector);
  expect(back!.mirrored).toBe(true);
  expect(back!.intensity).toBeCloseTo(0.3, 9);
});
