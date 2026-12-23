import { describe, expect, it } from 'vitest';
import { usinePlan, usineRoom } from '../src/content/maps/usine';
import { checkFloorPlan, planSegments } from '../src/content/floor-plan';
import { ductSides, ductSpan } from '../src/content/floor-plan-ducts';
import { floorPlanSchema } from '../src/content/room';
import { hasRoomSight } from '../src/content/room-sight-rule';
import { World } from '../src/runtime/world';
import '../src/runtime/families-all';
import { routeSchema } from '../src/content/route-schema';
import { RoomSight } from '../src/content/room-sight';
import { surfacePatches } from '../src/rendering/surfaces/patches';

/** The industrial base (docs/162): the rooms around the hall, their air ducts, and what is drawn of them. */
const room = usineRoom();
const plan = room.floorPlan!;
const names = (sight: RoomSight) => plan.rooms.filter((_, index) => sight.seen[index]).map(item => item.id).sort();
const shut = () => 0;
/** The middle of a room's main rectangle, at the height of the third-person camera. */
const middle = (id: string): [number, number, number] => {
  const item = plan.rooms.find(entry => entry.id === id)!;
  return [item.x + item.width / 2, 1.2, item.z + item.depth / 2];
};

describe('base Zindustriel', () => {
  it('has a plan without a problem', () => {
    expect(checkFloorPlan(floorPlanSchema.parse(usinePlan()))).toEqual([]);
  });

  it('has only floor lines the editor accepts', () => {
    for (const route of room.routes ?? []) expect(routeSchema.safeParse(route).success, route.id).toBe(true);
  });

  it('gives the camera the same obstacles whether it looks at the whole level or around R-01', () => {
    const world = new World(room);
    let blocked = 0;
    for (const { id } of plan.rooms.slice(0, 14)) {
      const from = middle(id);
      const around = world.obstructionAround(from, 3, 'camera');
      for (let turn = 0; turn < 40; turn++) {
        const yaw = turn * 0.7;
        const pitch = (turn % 7) * 0.2;
        const end: [number, number, number] = [from[0] + 3 * Math.sin(yaw) * Math.cos(pitch), from[1] + 3 * Math.sin(pitch), from[2] + 3 * Math.cos(yaw) * Math.cos(pitch)];
        for (const margin of [0, 0.07]) {
          const free = around(from, end, margin);
          expect(free, `${id}, ${turn}`).toBe(world.obstruction(from, end, margin, undefined, 'camera'));
          if (free < 1) blocked++;
        }
      }
    }
    expect(blocked).toBeGreaterThan(100);
  });

  it('keeps its free places empty behind five shut doors', () => {
    const doors = plan.doors.filter(door => door.id.startsWith('porte-libre-'));
    expect(doors).toHaveLength(5);
    const outside = planSegments(plan).filter(item => item.door && (!item.before || !item.after)).map(item => item.door!.id);
    for (const door of doors) expect(outside).toContain(door.id);
  });

  it('keeps both walls of every duct, along its bends and past its branches', () => {
    for (const duct of plan.ducts) {
      const shell = room.entities.filter(entity => entity.id.startsWith(`plan-duct-${duct.id}-`) && /Coque|Paroi/.test(entity.label))
        .flatMap(entity => (entity.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }]).map(box => [0, 2].map(axis => [
          entity.position[axis]! + (box.min[axis]! - 0.5) * entity.size[axis]!, entity.position[axis]! + (box.max[axis]! - 0.5) * entity.size[axis]!] as const)));
      const { HALF } = ductSpan(duct);
      ductSides(duct).forEach(side => {
        // Clear of the bends and of the branches: somewhere along the leg, each wall must stand.
        for (const way of [-1, 1]) {
          const hits = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].filter(share => {
            const at = [side.from[0] + share * (side.to[0] - side.from[0]), side.from[1] + share * (side.to[1] - side.from[1])];
            at[side.axis === 'x' ? 1 : 0]! += way * (HALF + 0.025);
            return shell.some(([x, z]) => at[0]! > x![0] && at[0]! < x![1] && at[1]! > z![0] && at[1]! < z![1]);
          });
          expect(hits.length, `${duct.id} ${side.from} → ${side.to}, côté ${way}`).toBeGreaterThan(3);
        }
      });
    }
  });
});

describe('conduits de la base', () => {
  it('takes R-01, folded, from the server room to the hall', () => {
    const world = new World({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } });
    const way: readonly [number, number][] = [[-16.4, 9.5], [-10.7, 9.5], [-10.7, 12.2], [0.4, 12.2], [0.4, 3.6]];
    world.player.splice(0, 3, way[0]![0] + 0.25, 0, way[0]![1]);
    world.heading = -Math.PI / 2;
    let [next, highest] = [1, 0];
    for (let tick = 0; tick < 6000 && next < way.length; tick++) {
      const [dx, dz] = [way[next]![0] - world.player[0], way[next]![1] - world.player[2]];
      if (Math.hypot(dx, dz) < 0.12) { next++; continue; }
      const turn = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - world.heading), Math.cos(Math.atan2(-dx, -dz) - world.heading));
      world.heading += Math.max(-0.2, Math.min(0.2, turn));
      world.drive(Math.abs(turn) > 0.4 ? 0 : 1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    expect({ at: next, x: world.player[0].toFixed(1), z: world.player[2].toFixed(1) }).toMatchObject({ at: way.length });
    expect(highest).toBeGreaterThan(1.95);
  });
});

describe('pièces dessinées (RoomSight)', () => {
  it('is only followed on a plan of several rooms on one storey', () => {
    expect(hasRoomSight(room)).toBe(true);
    expect(hasRoomSight({ floorPlan: { ...plan, rooms: plan.rooms.slice(0, 3) } })).toBe(false);
    expect(hasRoomSight({ floorPlan: { ...plan, storeys: [{ label: 'a' }, { label: 'b' }] } })).toBe(false);
    expect(hasRoomSight({})).toBe(false);
  });

  it('draws the room of the camera alone behind shut doors, and the next one as soon as a door moves', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    expect(sight.update(middle('rh'), middle('rh'), shut)).toBe(true);
    expect(names(sight)).toEqual(['rh']);
    expect(sight.update(middle('rh'), middle('rh'), shut)).toBe(false);
    sight.update(middle('rh'), middle('rh'), leaf => (leaf === 'plan-door-porte-rh-direction' ? 0.01 : 0));
    expect(names(sight)).toEqual(['direction', 'rh']);
  });

  it('sees through an opening without a leaf, and keeps the room of R-01', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    sight.update([0, 1.2, 12.2], [0, 0, 12.2], shut);
    expect(names(sight)).toEqual(['couloir-1', 'couloir-2']);
    sight.update(middle('rh'), middle('pause'), shut);
    expect(names(sight)).toEqual(['pause', 'rh']);
  });

  it('draws where a duct leads while the camera is in it, not under it', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    sight.update([0.4, 2.15, 8], [0.4, 2, 8], shut);
    expect(names(sight)).toContain('halle');
    sight.update([0.4, 1.2, 8], [0.4, 0, 8], shut);
    expect(names(sight)).toEqual(['open-space']);
  });

  it('counts, for the resource monitor, one opened door at a time', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    const sets = sight.scenarios(plan.rooms.findIndex(item => item.id === 'rh')).map(rooms => rooms.map(index => plan.rooms[index]!.id).sort());
    expect(sets).toContainEqual(['direction', 'rh']);
    expect(sets).toContainEqual(['couloir-1', 'rh']);
    expect(sets.every(set => !(set.includes('direction') && set.includes('halle')))).toBe(true);
  });

  it('draws everything from outside or from above', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    for (const camera of [[90, 1, 90], [0, 12, 8]]) {
      sight.update(middle('rh'), middle('rh'), shut);
      sight.update(camera, middle('rh'), shut);
      expect(sight.seen.every(Boolean)).toBe(true);
    }
  });

  it('ties each still object to its room, and a wall to a room by face', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    const index = (id: string) => plan.rooms.findIndex(item => item.id === id);
    const desk = room.entities.find(entity => entity.label === 'Bureau des RH')!;
    expect(sight.zoneOf(desk)).toBe(index('rh'));
    expect(sight.zoneOf(room.entities.find(entity => entity.id.startsWith('plan-duct-air-rh-'))!)).toBe(-1);
    // The wall between the HR office and the management, x 8.3 or so: one face each side.
    const wall = { id: 'w', position: [plan.rooms[index('direction')]!.x, 1, 7.5] as [number, number, number] };
    const face = (way: number) => ({ positions: [way * 0.05, 0, -1, way * 0.05, 1, -1, way * 0.05, 0, 1], normals: [way, 0, 0, way, 0, 0, way, 0, 0] });
    expect(sight.faceZone(wall, face(-1))).toBe(index('rh'));
    expect(sight.faceZone(wall, face(1))).toBe(index('direction'));
  });

  it('draws a duct with the rooms it crosses, and while R-01 is in one', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    const shell = room.entities.find(entity => entity.id.startsWith('plan-duct-air-rh-') && entity.surface)!;
    const zone = sight.faceZone(shell, surfacePatches(shell)[0]!);
    expect(sight.roomsOf(zone)).toContain(plan.rooms.findIndex(item => item.id === 'rh'));
    sight.update(middle('rh'), middle('rh'), shut);
    expect(sight.zoneShown(zone)).toBe(true);
    sight.update(middle('vestiaire-f'), middle('vestiaire-f'), shut);
    expect(sight.zoneShown(zone)).toBe(false);
    const duct = plan.ducts.find(item => item.id === 'air-sud')!;
    const inside = [(duct.points[0]![0] + duct.points[1]![0]) / 2, (duct.levels?.[0] ?? duct.elevation ?? 0) + 0.3, (duct.points[0]![1] + duct.points[1]![1]) / 2];
    sight.update(inside, inside, shut);
    expect(sight.zoneShown(zone)).toBe(true);
  });

  it('joins the zones of several rooms without ever hiding what one of them showed', () => {
    const sight = new RoomSight({ floorPlan: plan, entities: room.entities });
    const areas = new Map<number, number>();
    for (const entity of room.entities) if (entity.surface) for (const patch of surfacePatches(entity)) areas.set(sight.faceZone(entity, patch), 1);
    const joined = sight.join(areas);
    const several = [...areas.keys()].filter(zone => zone > plan.rooms.length);
    expect(several.length).toBeGreaterThan(10);
    expect(new Set(several.map(joined)).size).toBeLessThanOrEqual(4);
    for (const { id } of plan.rooms) {
      sight.update(middle(id), middle(id), shut);
      for (const zone of several) if (sight.zoneShown(zone)) expect(sight.zoneShown(joined(zone)), `${id}, zone ${zone}`).toBe(true);
    }
  });
});
