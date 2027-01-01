// Docs/252 (greg 2027-01-01) : la cage d'escalier se pose comme un ascenseur, contre l'extérieur d'une pièce, avec une
// entrée du même côté à chaque étage ; la cage à tapis roulant aussi, dans les deux sens.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { cageShape } from '../src/content/floor-plan-cages';
import { storeyElevation, storeyPlan } from '../src/content/floor-plan-storeys';
import { levelPassages } from '../src/content/level-passages';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { roomBeside } from '../src/content/rooms-in-view';
import { addCore, CORE_KINDS, coreNeeds, coreSpot, coreWays, planCores, removeCore, setCoreTwoWay, type Climber, type CoreKind } from '../src/content/stair-cores';
import { World } from '../src/runtime/world';

/** One room of 6 × 5 m on each of `count` storeys. */
function tower(count: number): FloorPlan {
  const ground = singleRoomPlan(6, 5, 2.6);
  const room = ground.rooms[0]!;
  return floorPlanSchema.parse({
    ...ground, storeys: Array.from({ length: count }, (_, index) => ({ label: index ? `Étage ${index}` : 'Rez-de-chaussée' })),
    rooms: Array.from({ length: count }, (_, storey) => ({ ...room, id: `salle-${storey}`, label: `Salle ${storey}`, ...(storey ? { storey } : {}) })),
  });
}
const room = tower(1).rooms[0]!;
const middle = [room.x + 3, room.z + 2.5] as const;
/** Pointers outside each wall, and the way a stairwell goes in from there. */
const SIDES = [[[room.x + 7, middle[1]], '+x'], [[room.x - 1, middle[1]], '-x'], [[middle[0], room.z + 6], '+z'], [[middle[0], room.z - 1], '-z']] as const;

function laid(whole: FloorPlan, kind: CoreKind, climber: Climber, to: number, point: readonly [number, number] = SIDES[0][0]) {
  const spot = coreSpot(whole, { kind, climber, from: 0, to }, point);
  const made = addCore(whole, { kind, climber, from: 0, to, rect: spot.rect, direction: spot.direction, link: 'passage' });
  if ('reason' in made) throw new Error(made.reason);
  return { ...made, spot };
}

describe('cage posée contre l’extérieur d’une pièce', () => {
  for (const kind of ['landing', 'around', 'belt'] as const) for (const [point, towards] of SIDES) {
    it(`${kind}, mur ${towards} : tournée seule vers la pièce, une entrée au même endroit à chaque étage`, () => {
      const { plan, id, spot } = laid(tower(3), kind, 'robot', 2, point);
      expect(spot).toMatchObject({ direction: towards, open: true, free: true });
      expect(checkFloorPlan(plan)).toEqual([]);
      const need = coreNeeds(kind, 'robot');
      const [length, across] = towards[1] === 'x' ? [spot.rect.width, spot.rect.depth] : [spot.rect.depth, spot.rect.width];
      expect([length, across]).toEqual([need.length, need.across]);
      // One opening a storey, one over the other.
      expect(plan.doors.map(door => door.storey ?? 0).sort()).toEqual([0, 1, 2]);
      expect(new Set(plan.doors.map(door => `${door.x} ${door.z} ${door.width}`)).size).toBe(1);
      // Right in front of the lane of the way in, which is the way out too.
      const stairs = plan.stairs.find(item => item.core === id)!;
      const shape = cageShape(stairs, storeyElevation(plan, 1));
      expect(shape.exit).toEqual(shape.entrance);
      const across2 = towards[1] === 'x' ? 'z' : 'x';
      expect(stairs[across2]).toBeCloseTo(plan.doors[0]![across2], 6);
      expect(planCores(plan)).toMatchObject([{ id, kind, climber: 'robot', from: 0, to: 2 }]);
    });
  }

  it('un clic dans la pièce la met derrière le mur le plus proche ; la molette choisit le mur', () => {
    const spec = { kind: 'landing', climber: 'robot', from: 0, to: 1 } as const;
    const inside = [room.x + 5.6, middle[1]] as const;
    expect(coreSpot(tower(2), spec, inside).rect.x).toBe(room.x + room.width);
    expect(coreSpot(tower(2), spec, inside, '-z')).toMatchObject({ direction: '-z', open: true });
    // Far from any wall: laid there, closed until a room comes.
    expect(coreSpot(tower(2), spec, [40, 40])).toMatchObject({ open: false, free: true });
  });

  it('la place prise à un étage du dessus : un autre mur, sinon rien', () => {
    const plan = tower(2);
    const blocked = floorPlanSchema.parse({ ...plan, rooms: [...plan.rooms, { ...room, id: 'aile', label: 'Aile', storey: 1, x: room.x + room.width }] });
    const spec = { kind: 'landing', climber: 'robot', from: 0, to: 1 } as const;
    expect(coreSpot(blocked, spec, SIDES[0][0], '+x').free).toBe(false);
    expect(coreSpot(blocked, spec, [room.x + 5.6, room.z + 0.5])).toMatchObject({ free: true, direction: '-z' });
  });

  it('un étage encore vide : rien ne s’ouvre ; la pièce tracée ensuite s’ouvre en face de l’entrée', () => {
    const { plan, id } = laid(tower(1), 'belt', 'robot', 1);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(plan.doors.filter(door => door.storey === 1)).toEqual([]);
    const upper = roomBeside(storeyPlan(plan, 1), [room.x, room.z], [room.x + 5.9, room.z + room.depth], 0.5, 'none', new Set(), coreWays(plan));
    if (!upper || 'reason' in upper) throw new Error('pièce refusée');
    expect(upper.cores).toHaveLength(1);
    const [door] = upper.plan.doors;
    const way = coreWays(plan).get(id)!;
    expect([door!.x, door!.z, door!.width]).toEqual([way.x, way.z, way.width]);
  });

  it('dessous, le parcours passe par la cage : salle, cage, cage du dessus, salle', () => {
    const { plan } = laid(tower(2), 'belt', 'robot', 1);
    const made = roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour'));
    const passages = levelPassages(made);
    const cores = plan.rooms.filter(item => item.core).map(item => item.id);
    expect(passages.filter(item => item.kind === 'stairs').map(item => [item.from, item.to].sort())).toEqual([cores.sort()]);
    expect(passages.filter(item => item.kind === 'opening')).toHaveLength(2);
  });

  it('se retire sans laisser d’ouverture ; les deux sens se règlent pour toute la cage', () => {
    const { plan, id } = laid(tower(3), 'belt', 'robot', 2);
    expect(plan.stairs.every(item => item.twoWay)).toBe(true);
    const oneWay = setCoreTwoWay(plan, id, false);
    expect(oneWay.stairs.some(item => item.twoWay)).toBe(false);
    expect(setCoreTwoWay(oneWay, id, true)).toEqual(plan);
    expect(removeCore(plan, id).doors).toEqual([]);
    expect(CORE_KINDS.belt).toContain('tapis');
  });
});

describe('jouée par R-01, trois étages', () => {
  type Point = [number, number];
  /** From the room's side of the way in, up every flight, out on the last storey. */
  function route(plan: FloorPlan) {
    const first = plan.stairs[0]!;
    const sign = first.direction[0] === '+' ? 1 : -1;
    const out: Point = first.direction[1] === 'x' ? [first.x - sign * 0.8, first.z] : [first.x, first.z - sign * 0.8];
    const points: Point[] = [out];
    for (const stairs of [...plan.stairs].sort((a, b) => (a.storey ?? 0) - (b.storey ?? 0))) {
      const shape = cageShape(stairs, storeyElevation(plan, (stairs.storey ?? 0) + 1) - storeyElevation(plan, stairs.storey ?? 0));
      const half = (stairs.climber ? 1 : 0.6) / 2;
      for (const { rect, slope } of shape.flights) {
        const [x0, x1, z0, z1, mx, mz] = [rect.x, rect.x + rect.width, rect.z, rect.z + rect.depth, rect.x + rect.width / 2, rect.z + rect.depth / 2];
        points.push(...({ '+x': [[x0 - half, mz], [x1 + half, mz]], '-x': [[x1 + half, mz], [x0 - half, mz]], '+z': [[mx, z0 - half], [mx, z1 + half]], '-z': [[mx, z1 + half], [mx, z0 - half]] } as Record<string, Point[]>)[slope]!);
      }
      points.push([...shape.inner!]);
    }
    return [...points, out];
  }
  function walk(world: World, points: readonly Point[]) {
    for (const [tx, tz] of points) {
      let gap = Infinity;
      for (let i = 0; i < 500; i++) {
        const [dx, dz] = [tx - world.player[0], tz - world.player[2]];
        gap = Math.hypot(dx, dz);
        if (gap < 0.05) break;
        world.step(dx / gap, dz / gap, 1 / 30);
      }
      if (gap >= 0.05) throw new Error(`bloqué vers ${tx.toFixed(2)} ${tz.toFixed(2)} : ${world.player.map(value => value.toFixed(2)).join(' ')}`);
    }
  }
  const play = (plan: FloorPlan, mode: 'compact' | 'humanoid', at: Point) => {
    const made = floorPlanRoom(plan, 'tour', 'Tour');
    const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: [mode], start: mode } } }));
    [world.player[0], world.player[2]] = at;
    return world;
  };

  for (const [kind, climber, side] of [['landing', 'robot', 0], ['landing', 'human', 1], ['around', 'robot', 2], ['around', 'human', 0], ['belt', 'robot', 3], ['belt', 'robot', 0]] as const) {
    it(`${kind} ${climber}, mur ${SIDES[side][1]} : monte au 2e, sort, rentre et redescend`, () => {
      const { plan } = laid(tower(3), kind, climber, 2, SIDES[side][0]);
      const points = route(plan);
      const world = play(plan, climber === 'human' ? 'humanoid' : 'compact', points[0]!);
      walk(world, points);
      expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 2), 2);
      walk(world, [...points].reverse());
      expect(world.player[1]).toBeCloseTo(0, 2);
    });
  }

  it('un rez-de-chaussée de 4,5 m : la cage s’allonge, l’entrée reste au même endroit', () => {
    const whole = floorPlanSchema.parse({ ...tower(3), storeys: [{ label: 'Rez-de-chaussée', height: 4.5 }, { label: 'Étage 1' }, { label: 'Étage 2' }] });
    const { plan, spot } = laid(whole, 'belt', 'robot', 2);
    expect(spot.rect.width).toBeGreaterThan(coreNeeds('belt', 'robot').length + 1);
    expect(new Set(plan.doors.map(door => `${door.x} ${door.z}`)).size).toBe(1);
    const points = route(plan);
    const world = play(plan, 'compact', points[0]!);
    walk(world, points);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 2), 2);
    walk(world, [...points].reverse());
    expect(world.player[1]).toBeCloseTo(0, 2);
  });

  it('on sort aussi à l’étage du milieu, par la même entrée', () => {
    const { plan } = laid(tower(3), 'belt', 'robot', 2);
    const points = route({ ...plan, stairs: plan.stairs.filter(item => !item.storey) });
    const world = play(plan, 'compact', points[0]!);
    walk(world, points);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 1), 2);
  });

  it('tapis : R-01 arrêté dessus est porté vers le haut s’il vient du bas, vers le bas s’il vient du haut', () => {
    const { plan } = laid(tower(2), 'belt', 'robot', 1);
    const points = route(plan);
    const world = play(plan, 'compact', points[0]!);
    const shape = cageShape(plan.stairs[0]!, storeyElevation(plan, 1));
    const ride = (flight: { rect: { x: number; width: number } }, from: number) => {
      const centre = flight.rect.x + flight.rect.width / 2;
      const way = Math.sign(centre - world.player[0]);
      while (Math.abs(world.player[0] - from) < 0.55) world.step(way, 0, 1 / 30);
      for (let i = 0; i < 240; i++) world.step(0, 0, 1 / 30);
    };
    walk(world, points.slice(0, 2));
    ride(shape.flights[0]!, points[1]![0]);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 1) / 2, 1);
    walk(world, points.slice(2));
    walk(world, [[...shape.inner!], points.at(-3)!]);
    const top = world.player[1];
    ride(shape.flights[1]!, points.at(-3)![0]);
    expect(world.player[1]).toBeLessThan(top - 1);
    // Kept by a save: the way the belts took.
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(World.restore(world.room, saved)?.snapshot()).toEqual(world.snapshot());
  });
});

it('les cages d’avant gardent leur dessin : rien ne change sans « shaft »', () => {
  const plan = tower(2);
  const old = floorPlanSchema.parse({ ...plan, stairs: [{ id: 'cage', x: room.x + 1, z: middle[1], direction: '+x', steps: 'switchback', belt: true }] });
  const flights = floorPlanEntities(old).filter(item => item.id.startsWith('plan-stairs-cage-volee-'));
  expect(flights).toHaveLength(3);
  for (const { mechanism } of flights) expect(mechanism).toEqual({ type: 'conveyor', axis: 'x', speed: expect.any(Number), acceleration: 2, on: true, approach: 1.5 });
});
