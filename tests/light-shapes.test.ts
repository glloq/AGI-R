import { describe, expect, it } from 'vitest';
import { circleCentre, circlePoints, doorOutline, openingBoxes, roomTour, shapePoints, sidesFollow, tourHeight, withLightShapes, type LightShape } from '../src/content/light-shapes';
import { currentRoomSchema, floorPlanSchema, type FloorPlan, type Room } from '../src/content/room';
import type { Glow } from '../src/content/route-schema';
import { tubeTooClose } from '../src/content/tube-route';
import { complexeRoom } from '../src/content/maps/complexe';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } };
const plan = (extra: object = {}, doors: object[] = [{ id: 'porte', x: 2, z: 0, kind: 'door', width: 1, height: 2 }]): FloorPlan => floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.1, doors, rooms: [{ id: 'a', label: 'A', x: 0, z: 0, width: 4, depth: 3, ...finish, ...extra }, { id: 'b', label: 'B', x: 0, z: -3, width: 4, depth: 3, ...finish }],
});
const near = (values: readonly number[]) => values.map(value => Math.round(value * 1000) / 1000);

describe('formes lumineuses (question 3194)', () => {
  it('un cercle fermé, à plat sur sa surface, dont le milieu se retrouve', () => {
    for (const face of [1, 3, 6]) {
      const points = circlePoints([1, 2, 3], face, 0.5), across = Math.floor((face - 1) / 2);
      expect(points.length).toBeLessThanOrEqual(32);
      expect(points[0]).toEqual(points.at(-1));
      expect(points.every(point => point[across] === [1, 2, 3][across] && Math.abs(Math.hypot(point[0] - 1, point[1] - 2, point[2] - 3) - 0.5) < 1e-3)).toBe(true);
      expect(near(circleCentre(points))).toEqual([1, 2, 3]);
    }
    expect(tubeTooClose(circlePoints([0, 0, 0], 3, 0.05))).toBe(false);
    expect(circlePoints([0, 0, 0], 3, 5).length).toBeLessThanOrEqual(32);
  });

  it('le contour d’une porte, du côté demandé, cadre compris', () => {
    // On the south face of the wall at z 0 (seen from A), 3 cm off the opening.
    expect(doorOutline(plan(), 'porte', 'a')!.map(near)).toEqual([[1.47, 0.03, 0.054, 5], [1.47, 2.03, 0.054, 5], [2.53, 2.03, 0.054, 5], [2.53, 0.03, 0.054, 5]]);
    expect(doorOutline(plan(), 'porte', 'b')![0]![2]).toBeCloseTo(-0.054);
    const framed = doorOutline(plan({}, [{ id: 'porte', x: 2, z: 0, kind: 'door', width: 1, height: 2, frame: 'wood' }]), 'porte', 'a')!;
    expect(framed[1]!.slice(0, 2)).toEqual([1.4, 2.1]);
    expect(doorOutline(plan(), 'absente', 'a')).toBeUndefined();
  });

  it('le tour d’une pièce, fermé, sous le plafond, ou le long de murs qui se suivent', () => {
    const tour = roomTour(plan(), 'a', 2.48)!;
    expect(tour).toHaveLength(9);
    expect(tour[0]).toEqual(tour.at(-1));
    expect(tour.every(([x, y, z]) => y === 2.48 && x > 0 && x < 4 && z > 0 && z < 3)).toBe(true);
    expect(tubeTooClose(tour)).toBe(false);
    expect(tourHeight(plan(), 'a')).toBe(2.48);
    expect(tourHeight(plan({ height: 3.5 }), 'a')).toBe(3.38);
    const two = roomTour(plan(), 'a', 2.48, ['south', 'west'])!;
    expect(two).toHaveLength(4);
    expect(new Set(two.map(point => point[3]))).toEqual(new Set([6, 1]));
    const room = plan().rooms[0]!;
    expect(sidesFollow(room, ['south', 'west'])).toBe(true);
    expect(sidesFollow(room, ['south', 'north'])).toBe(false);
    expect(sidesFollow(room, [])).toBe(false);
  });

  it('passe au-dessus d’une porte plutôt qu’en travers', () => {
    const line = roomTour(plan(), 'a', 1, ['north'])!;
    expect(line.map(([x, y]) => [x, y])).toEqual([[0.09, 1], [1.47, 1], [1.47, 2.03], [2.53, 2.03], [2.53, 1], [3.91, 1]]);
  });

  it('suit une pièce en L et une pièce surélevée', () => {
    const angled = roomTour(plan({ parts: [{ x: 4, z: 0, width: 2, depth: 1 }] }), 'a', 2.48)!;
    expect(angled[0]).toEqual(angled.at(-1));
    expect(angled).toHaveLength(13);
    expect(Math.max(...angled.map(([x]) => x))).toBeCloseTo(5.946);
    expect(roomTour(plan({ elevation: 0.5 }), 'a', 1, ['south'])![0]![1]).toBe(1.5);
  });

  const level = (floorPlan: FloorPlan, shape: LightShape, points = shapePoints(floorPlan, shape, circlePoints([1, 1, 0.054], 5, 0.4))!): Room => ({
    ...complexeRoom(), floorPlan, routes: [{ id: 'lueur', profile: 'glow', kind: 'strip', color: 'warm', radius: 0.015, spacing: 0.5, points, shape } satisfies Glow],
  }) as Room;
  const lit = (room: Room) => room.routes![0] as Glow;

  it('suit la porte ou la pièce quand le plan change', () => {
    const before = level(plan(), { kind: 'door', door: 'porte', room: 'a' });
    expect(withLightShapes(before)).toBe(before);
    const after = { ...before, floorPlan: plan({}, [{ id: 'porte', x: 3, z: 0, kind: 'door', width: 1, height: 2 }]) } as Room;
    expect(lit(withLightShapes(after, before)).points[0]![0]).toBeCloseTo(2.47);
    expect(lit(withLightShapes(after, before)).shape).toBeDefined();
    const gone = withLightShapes({ ...before, floorPlan: plan({}, []) } as Room, before);
    expect(lit(gone).shape).toBeUndefined();
    expect(lit(gone).points).toEqual(lit(before).points);
  });

  it('un point déplacé à la main en fait une ligne ordinaire ; un cercle déplacé entier reste un cercle', () => {
    const ring = level(plan(), { kind: 'circle', radius: 0.4, face: 5 });
    const pulled = { ...ring, routes: [{ ...lit(ring), points: lit(ring).points.map((point, index) => (index === 3 ? [point[0] + 0.2, point[1], point[2], 5] : point)) }] } as Room;
    expect(lit(withLightShapes(pulled, ring)).shape).toBeUndefined();
    const carried = { ...ring, routes: [{ ...lit(ring), points: lit(ring).points.map(point => [point[0] + 1, point[1], point[2], 5]) }] } as Room;
    expect(lit(withLightShapes(carried, ring)).shape).toBeDefined();
  });

  it('les ouvertures se visent d’un clic, avec la pièce de chaque côté', () => {
    const [box] = openingBoxes(plan());
    expect(box).toMatchObject({ door: 'porte', rooms: ['b', 'a'], axis: 'x' });
    expect(near(box!.position)).toEqual([2, 1, 0]);
  });

  it('Complexe : les trois formes, à leur place', () => {
    const room = complexeRoom(), shapes = (room.routes as Glow[]).filter(route => route.profile === 'glow' && route.shape);
    expect(shapes.map(route => route.shape!.kind).sort()).toEqual(['circle', 'door', 'room']);
    expect(withLightShapes(room)).toBe(room);
    expect(currentRoomSchema.safeParse(room).error?.issues ?? []).toEqual([]);
  });
});
