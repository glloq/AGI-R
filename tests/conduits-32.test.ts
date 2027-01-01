// CONDUITS-32 (greg 2027-01-01) : câbles et tuyaux au plafond, le long d'une paroi, sans coupure.
import { describe, expect, it } from 'vitest';
import { applyFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { conduitsRoom } from '../src/content/maps/conduits';
import { ductHeight, ductLevels, ductRoofAt, ductSides, ductSpan, type PlanDuct } from '../src/content/floor-plan-ducts';
import { isDuctTube } from '../src/content/duct-tubes';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type Room } from '../src/content/room';
import { routeIssues, routesOf, type Tube } from '../src/content/route-schema';
import { pipeJunctions } from '../src/content/tube-junctions';

const tubesOf = (room: Room) => routesOf(room.routes).filter(isDuctTube) as Tube[];
const of = (room: Room, id: string) => tubesOf(room).filter(tube => new RegExp(`^plan-duct-${id}-(cables|pipes)-`).test(tube.id));
/** A tube every 5 cm. */
const walk = (tube: Tube) => tube.points.slice(1).flatMap((b, index) => {
  const a = tube.points[index]!;
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.05);
  return Array.from({ length: steps + 1 }, (_, k) => [0, 1, 2].map(axis => a[axis]! + (b[axis]! - a[axis]!) * k / steps) as [number, number, number]);
});
/** How far under the ceiling of its duct a place is, and how far from its middle; nothing outside of it. */
const inDuct = (duct: PlanDuct, [x, y, z]: readonly [number, number, number]) => ductSides(duct).flatMap((side, index) => {
  const [along, across] = side.axis === 'x' ? [x, z - side.from[1]] : [z, x - side.from[0]];
  const ends = side.axis === 'x' ? [side.from[0], side.to[0]] : [side.from[1], side.to[1]];
  const { HALF } = ductSpan(duct);
  return along > Math.min(...ends) - HALF && along < Math.max(...ends) + HALF && Math.abs(across) < HALF
    ? [{ under: ductRoofAt(duct, index, Math.min(Math.max(...ends), Math.max(Math.min(...ends), along))) - y, aside: Math.abs(across) }] : [];
});

describe('câbles et tuyaux des conduits (carte « Conduits »)', () => {
  const room = conduitsRoom();
  const plan = room.floorPlan!;

  it('chaque conduit garni a les siens, sans objet de plus, et un tracé valable', () => {
    expect(routeIssues(room.routes)).toEqual([]);
    for (const duct of plan.ducts) {
      const tubes = of(room, duct.id);
      expect(tubes.length, duct.id).toBe(duct.fill === 'both' ? 5 : duct.fill === 'cables' ? 3 : duct.fill === 'pipes' ? 2 : 0);
    }
    expect(room.entities.some(entity => /^plan-duct-.+-(cables|pipes)/.test(entity.id))).toBe(false);
  });

  it('d’un bout à l’autre, au ras du plafond et le long d’une paroi, virages et pentes compris', () => {
    for (const duct of plan.ducts.filter(item => item.fill)) for (const tube of of(room, duct.id)) {
      const up = storeyElevation(plan, duct.storey ?? 0);
      const places = walk(tube).map(([x, y, z]) => [x, y - up, z] as const);
      const inside = places.map(place => inDuct(duct, place));
      // Every place of it that is in its duct hangs near the ceiling, out of the way of R-01.
      for (const [index, found] of inside.entries()) if (found.length) {
        expect(Math.min(...found.map(item => Math.abs(item.under))), `${tube.id} ${places[index]}`).toBeLessThan(0.13);
      }
      // It goes by every corner of its duct.
      for (const [x, z] of duct.points.slice(1, -1)) expect(Math.min(...places.map(place => Math.hypot(place[0] - x, place[2] - z))), tube.id).toBeLessThan(0.45);
      // And from one end to the other.
      for (const point of [duct.points[0]!, duct.points.at(-1)!]) expect(Math.min(...places.map(place => Math.hypot(place[0] - point[0], place[2] - point[1]))), tube.id).toBeLessThan(ductSpan(duct).HALF + 0.25);
    }
  });

  it('dans une branche, chacun se raccorde au même câble ou tuyau du conduit rejoint', () => {
    const tees = pipeJunctions(tubesOf(room)).map(item => [item.branch, item.host]);
    for (const [branch, host] of [['reseau-te', 'reseau'], ['reseau-pente', 'reseau'], ['large-branche', 'large']]) for (const index of [1, 2]) {
      expect(tees).toContainEqual([`plan-duct-${branch}-pipes-${index}`, `plan-duct-${host}-pipes-${index}`]);
    }
  });
});

describe('câbles et tuyaux d’un plan', () => {
  const made = (ducts: object[]) => {
    const base = singleRoomPlan(14, 10, 3);
    return floorPlanSchema.parse({ ...base, ducts });
  };
  const { x, z } = singleRoomPlan(14, 10, 3).rooms[0]!;

  it('une montée en rampe au milieu d’un côté : le tuyau monte avec le toit', () => {
    const plan = made([{ id: 'r', points: [[x + 1, z + 2], [x + 8, z + 2]], levels: [0, 0.25], fill: 'pipes' }]);
    const duct = plan.ducts[0]!;
    const [first] = of(floorPlanRoom(plan, 'essai', 'Essai'), 'r');
    const heights = walk(first!).map(place => place[1]);
    expect(Math.min(...heights)).toBeLessThan(ductHeight(duct));
    expect(Math.max(...heights)).toBeGreaterThan(ductLevels(duct)[1]! + ductHeight(duct) - 0.06);
  });

  it('les tracés de l’auteur restent, ceux d’un conduit retiré s’en vont', () => {
    const plan = made([{ id: 'r', points: [[x + 1, z + 2], [x + 8, z + 2]], fill: 'both' }]);
    const own = { id: 'cable-1', profile: 'cable', points: [[x + 1, 0.1, z + 5], [x + 4, 0.1, z + 5]] };
    const room = applyFloorPlan({ ...floorPlanRoom(plan, 'essai', 'Essai'), routes: [own] } as unknown as Room, plan);
    expect(room.routes).toHaveLength(6);
    expect(applyFloorPlan(room, { ...plan, ducts: [] }).routes!.map(route => route.id)).toEqual(['cable-1']);
  });

  it('à court de tracés, chaque conduit garde au moins un câble et un tuyau', () => {
    const plan = made(Array.from({ length: 8 }, (_, index) => ({ id: `d${index}`, points: [[x + 1, z + 1 + index], [x + 8, z + 1 + index]], fill: 'both' })));
    const others = Array.from({ length: 108 }, (_, index) => ({ id: `cable-${index}`, profile: 'cable', points: [[0, 0.1, 0], [1, 0.1, 0]] }));
    const room = applyFloorPlan({ ...floorPlanRoom(plan, 'essai', 'Essai'), routes: others } as unknown as Room, plan);
    expect(room.routes).toHaveLength(128);
    for (const duct of plan.ducts) for (const kind of ['cables', 'pipes']) expect(room.routes!.some(route => route.id === `plan-duct-${duct.id}-${kind}-1`)).toBe(true);
  });
});
