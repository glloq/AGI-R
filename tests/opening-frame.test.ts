import { expect, test } from 'vitest';
import { FRAME_SIZES, FRAME_STYLES, frameFor, hatchFrameFor } from '../src/content/opening-frame';
import { roomSchema } from '../src/content/room-migrations';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import hangar from './e2e/fixtures/salles/hangar.json';

const door = { id: 'porte', axis: 'x' as const, line: -4, from: -0.45, to: 0.45, base: 0, height: 2.1, wall: 0.15 };
const box = (frame: ReturnType<typeof frameFor>, index: number) => {
  const { min, max } = frame.colliders![index]!;
  return [0, 1, 2].map(axis => [frame.position[axis]! + (min[axis]! - 0.5) * frame.size[axis]!, frame.position[axis]! + (max[axis]! - 0.5) * frame.size[axis]!]);
};

test('encadrement de porte : jambages et tête en mètres, pas étirés avec la porte', () => {
  const { jamb, head, proud, lining } = FRAME_SIZES.door;
  for (const width of [0.9, 2]) {
    const frame = frameFor({ ...door, from: -width / 2, to: width / 2 });
    expect(frame.colliders).toHaveLength(3);
    const [left, right, top] = [box(frame, 0), box(frame, 1), box(frame, 2)];
    // Each jamb: its casing width outside the opening, its lining inside, whatever the door's width.
    expect(left[0]![0]).toBeCloseTo(-width / 2 - jamb, 4);
    expect(left[0]![1]).toBeCloseTo(-width / 2 + lining, 4);
    expect(right[0]![0]).toBeCloseTo(width / 2 - lining, 4);
    // The head over the clear height, through the wall and proud of both faces.
    expect(top[1]![0]).toBeCloseTo(2.1 - lining, 4);
    expect(top[1]![1]).toBeCloseTo(2.1 + head, 4);
    expect(top[2]![0]).toBeCloseTo(-4 - 0.075 - proud, 4);
    expect(top[2]![1]).toBeCloseTo(-4 + 0.075 + proud, 4);
  }
});

test('encadrement : sous le plafond, sur un mur selon z, valide dans une salle', () => {
  // An opening up to the ceiling has no head.
  expect(frameFor({ ...door, height: 2.5, ceiling: 2.5 }).colliders).toHaveLength(2);
  const turned = frameFor({ ...door, axis: 'z', line: 3 });
  expect(turned.position[0]).toBe(3);
  expect(turned.size[2]).toBeGreaterThan(turned.size[0]);
  // Along the wall is z: the jambs split the box along z.
  expect(turned.colliders![0]!.max[2]).toBeLessThan(0.2);
  const room = hangar as unknown as { entities: unknown[] };
  const entities = [...room.entities, turned, frameFor({ ...door, id: 'chatiere', from: 2, to: 2.6, height: 0.55 }, { style: 'wood', size: 'crawl' }), ...hatchFrameFor({ id: 'trappe', x: 1, z: 1, width: 0.8, depth: 0.8, floor: 0 })];
  expect(() => roomSchema.parse({ ...room, entities })).not.toThrow();
});

test('encadrement : peu de faces, et du matériau de son style', () => {
  const frame = frameFor(door, { style: 'metal' });
  // Three boxes, six faces each: 36 triangles, merged with the decor.
  expect(surfacePatches(frame)).toHaveLength(18);
  expect(frame.surface?.material).toBe(FRAME_STYLES.metal.material);
});

test('bord de trappe : quatre planches minces autour, qui ne bloquent pas le robot', () => {
  const boards = hatchFrameFor({ id: 'trappe', x: 0, z: 0, width: 1, depth: 0.6, floor: 0.2 });
  expect(boards).toHaveLength(4);
  for (const board of boards) {
    expect(board.solid).toBe(false);
    expect(board.size[1]).toBeLessThan(0.01);
    expect(board.position[1]).toBeGreaterThan(0.2);
  }
  // They cover the edges of the hatch by their lining, no more.
  const north = boards[0]!;
  expect(north.position[2] + north.size[2] / 2).toBeCloseTo(FRAME_SIZES.hatch.lining, 4);
});
