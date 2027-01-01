// Docs/252 (greg 2027-01-01) : la cage d'escalier se pose comme un ascenseur, contre l'extérieur d'une pièce, avec une
// entrée du même côté à chaque étage ; la cage à tapis roulant aussi, dans les deux sens.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { cageShape } from '../src/content/floor-plan-cages';
import { storeyElevation, storeyPlan } from '../src/content/floor-plan-storeys';
import { levelPassages } from '../src/content/level-passages';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { moveOpening } from '../src/content/room-stack';
import { setRoomCeiling, setStoreyHeight } from '../src/content/room-levels';
import { roomBeside } from '../src/content/rooms-in-view';
import { addCore, CORE_KINDS, coreNeeds, coreSpot, coreWays, planCores, removeCore, setCoreTop, setCoreTwoWay, type Climber, type CoreKind } from '../src/content/stair-cores';
import { fittedStairs } from '../src/content/stairs-fit';
import { viewTops } from '../src/rendering/room-mask';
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
      // Onto the landing of the way in, which is the way out too.
      const stairs = plan.stairs.find(item => item.core === id)!;
      const shape = cageShape(stairs, storeyElevation(plan, 1));
      expect(shape.exit).toEqual(shape.entrance);
      const across2 = towards[1] === 'x' ? 'z' : 'x';
      const [low, size] = across2 === 'x' ? [shape.front!.x, shape.front!.width] : [shape.front!.z, shape.front!.depth];
      expect(Math.abs(plan.doors[0]![across2] - low - size / 2)).toBeLessThan(0.09);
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

type Point = [number, number];
/** From the room's side of the way in, up every flight, out on the last storey. */
function route(plan: FloorPlan) {
  const first = plan.stairs[0]!;
  const core = plan.rooms.find(item => item.core === first.core)!;
  const [door] = plan.doors.filter(item => !item.storey);
  const away = (at: number, low: number, size: number) => (Math.abs(at - low) < 0.01 ? -1 : Math.abs(at - low - size) < 0.01 ? 1 : 0);
  const off: Point = [away(door!.x, core.x, core.width), away(door!.z, core.z, core.depth)];
  const out: Point = [door!.x + off[0] * 0.8, door!.z + off[1] * 0.8];
  // Straight through the opening, then to the first lane.
  const within: Point = [door!.x - off[0] * (first.climber ? 0.575 : 0.375), door!.z - off[1] * (first.climber ? 0.575 : 0.375)];
  const points: Point[] = [out, within];
  for (const stairs of [...plan.stairs].sort((a, b) => (a.storey ?? 0) - (b.storey ?? 0))) {
    const shape = cageShape(stairs, storeyElevation(plan, (stairs.storey ?? 0) + 1) - storeyElevation(plan, stairs.storey ?? 0));
    const half = (stairs.climber ? 1 : 0.6) / 2;
    for (const { rect, slope } of shape.flights) {
      const [x0, x1, z0, z1, mx, mz] = [rect.x, rect.x + rect.width, rect.z, rect.z + rect.depth, rect.x + rect.width / 2, rect.z + rect.depth / 2];
      points.push(...({ '+x': [[x0 - half, mz], [x1 + half, mz]], '-x': [[x1 + half, mz], [x0 - half, mz]], '+z': [[mx, z0 - half], [mx, z1 + half]], '-z': [[mx, z1 + half], [mx, z0 - half]] } as Record<string, Point[]>)[slope]!);
    }
    points.push([...shape.inner!]);
  }
  return [...points, within, out];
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

describe('jouée par R-01, trois étages', () => {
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
    walk(world, points.slice(0, 3));
    ride(shape.flights[0]!, points[2]![0]);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 1) / 2, 1);
    walk(world, points.slice(3));
    walk(world, [points.at(-2)!, [...shape.inner!], points.at(-4)!]);
    const top = world.player[1];
    ride(shape.flights[1]!, points.at(-4)![0]);
    expect(world.player[1]).toBeLessThan(top - 1);
    // Kept by a save: the way the belts took.
    const saved = JSON.parse(JSON.stringify(world.snapshot()));
    expect(World.restore(world.room, saved)?.snapshot()).toEqual(world.snapshot());
  });
});

describe('les murs et l’ouverture de la cage sont ceux du plan (docs/252)', () => {
  /** A room against each side of the shaft, on both storeys: its opening may go to any of its walls. */
  function around(kind: CoreKind, climber: Climber = 'robot') {
    const { plan: made, id } = laid(tower(2), kind, climber, 1);
    const shaft = made.rooms.find(item => item.core === id)!;
    const model = made.rooms.find(item => !item.core)!;
    const rooms = [0, 1].flatMap(storey => [
      { ...model, id: `nord-${storey}`, label: `Nord ${storey}`, x: shaft.x, z: shaft.z - 3, width: shaft.width, depth: 3, ...(storey ? { storey } : {}) },
      { ...model, id: `sud-${storey}`, label: `Sud ${storey}`, x: shaft.x, z: shaft.z + shaft.depth, width: shaft.width, depth: 3, ...(storey ? { storey } : {}) },
      { ...model, id: `est-${storey}`, label: `Est ${storey}`, x: shaft.x + shaft.width, z: shaft.z, width: 3, depth: shaft.depth, ...(storey ? { storey } : {}) },
    ]);
    return { plan: floorPlanSchema.parse({ ...made, rooms: [...made.rooms, ...rooms] }), shaft };
  }
  const moved = (plan: FloorPlan, x: number, z: number, storey = 0) => {
    const before = roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour'));
    return rebuiltByPlan(before, { ...plan, doors: plan.doors.map(door => ((door.storey ?? 0) === storey ? { ...door, x, z } : door)) }).floorPlan! as FloorPlan;
  };

  it('aucun mur contre ceux de la pièce : il ne reste à la cage que son noyau', () => {
    for (const kind of ['landing', 'around', 'belt'] as const) {
      const { plan, id } = laid(tower(2), kind, 'robot', 1);
      const own = floorPlanEntities(plan).find(item => item.id === `plan-stairs-${plan.stairs[0]!.id}-murs`)!;
      // Short of the walls by a lane at least, but for the rail beside the last landing.
      const { inside } = cageShape(plan.stairs[0]!, storeyElevation(plan, 1));
      expect(own.size[0]).toBeLessThan(inside.width - 0.5);
      expect(own.size[2]).toBeLessThan(inside.depth - (kind === 'around' ? 0.5 : 1));
      // The landing is flush with the floor of the storey above, and meets the face of the wall.
      const shaft = plan.rooms.find(item => item.core === id)!;
      expect(cageShape(plan.stairs[0]!, 2.76).front!.x - shaft.x).toBeCloseTo(0.075, 6);
    }
  });

  for (const kind of ['landing', 'around', 'belt'] as const) for (const where of ['glissée', 'nord', 'sud', 'est'] as const) {
    it(`${kind}, ouverture ${where} : la cage la suit, l’autre étage aussi, et R-01 monte et redescend`, () => {
      const { plan, shaft } = around(kind);
      const [x, z] = { glissée: [shaft.x, shaft.z + 0.6], nord: [shaft.x + shaft.width - 0.6, shaft.z], sud: [shaft.x + 0.6, shaft.z + shaft.depth], est: [shaft.x + shaft.width, shaft.z + shaft.depth / 2] }[where] as [number, number];
      const next = moved(plan, x, z);
      expect(checkFloorPlan(next)).toEqual([]);
      const [low, high] = [next.doors.find(door => !door.storey)!, next.doors.find(door => door.storey === 1)!];
      expect(Math.hypot(low.x - x, low.z - z)).toBeLessThan(kind === 'around' ? 1.1 : 0.2);
      // On another wall: the other storey's opening went to the same place.
      if (where !== 'glissée') expect([high.x, high.z]).toEqual([low.x, low.z]);
      const points = route(next);
      const world = play(next, 'compact', points[0]!);
      walk(world, points);
      expect(world.player[1]).toBeCloseTo(storeyElevation(next, 1), 2);
      walk(world, [...points].reverse());
      expect(world.player[1]).toBeCloseTo(0, 2);
    });
  }

  it('déplacée à l’étage, celle du bas la suit ; une pièce tracée ensuite s’ouvre au même endroit', () => {
    const { plan, shaft } = around('belt');
    const next = moved(plan, shaft.x + shaft.width, shaft.z + 0.6, 1);
    expect(next.doors.every(door => door.x === shaft.x + shaft.width)).toBe(true);
    const way = coreWays(next).get(shaft.core!)!;
    expect(way).toMatchObject({ axis: 'z', x: next.doors[0]!.x, z: next.doors[0]!.z });
  });

  it('glissée trop près d’un coin dans la vue, elle se pose au plus près ; l’escalier fait demi-tour', () => {
    const { plan, shaft } = around('belt');
    const made = moveOpening(plan, plan.doors.find(door => !door.storey)!.id, 0, [shaft.x + shaft.width - 0.2, shaft.z + shaft.depth], 0.05);
    if ('reason' in made) throw new Error(made.reason);
    const next = rebuiltByPlan(roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour')), made.plan).floorPlan! as FloorPlan;
    expect(next.stairs[0]!.direction).toBe('-x');
    expect(next.doors.map(door => door.x)).toEqual([next.doors[0]!.x, next.doors[0]!.x]);
    expect(shaft.x + shaft.width - next.doors[0]!.x).toBeCloseTo(0.61, 2);
  });

  it.each([['landing', 'robot'], ['around', 'human'], ['belt', 'robot']] as const)('%s (%s) : monter plus haut après la pose donne la cage posée d’emblée à cette hauteur, et redescendre revient', (kind, climber) => {
    const entities = (plan: FloorPlan) => floorPlanEntities(plan).map(item => JSON.stringify(item)).sort();
    for (const storeys of [2, 4]) {
      const low = laid(tower(storeys), kind, climber, 1);
      const high = setCoreTop(low.plan, low.id, 3);
      if ('reason' in high) throw new Error(high.reason);
      expect(checkFloorPlan(high.plan)).toEqual([]);
      expect(entities(high.plan)).toEqual(entities(laid(tower(storeys), kind, climber, 3).plan));
      const back = setCoreTop(high.plan, low.id, 1);
      if ('reason' in back) throw new Error(back.reason);
      expect(entities(back.plan)).toEqual(entities(low.plan));
    }
  });

  it('monter plus haut est refusé quand une pièce occupe la place, et dit laquelle', () => {
    const { plan, id } = laid(tower(3), 'belt', 'robot', 1);
    const shaft = plan.rooms.find(item => item.core === id)!;
    const over = floorPlanSchema.parse({ ...plan, rooms: [...plan.rooms, { ...plan.rooms[0]!, id: 'bureau', label: 'Bureau', storey: 2, x: shaft.x, z: shaft.z, width: shaft.width, depth: shaft.depth }] });
    expect(setCoreTop(over, id, 2)).toEqual({ reason: expect.stringContaining('Étage 2 occupe la place') as string });
    expect(setCoreTop(plan, id, 0)).toHaveProperty('reason');
  });

  it('du bas de la cage, l’étage du dessus se dessine ; la pièce d’à côté aussi, par l’ouverture', () => {
    const { plan, id } = laid(tower(3), 'belt', 'robot', 2);
    const tops = viewTops(plan);
    const of = (test: (room: FloorPlan['rooms'][number]) => boolean) => plan.rooms.flatMap((item, index) => (test(item) ? [tops[index]] : []));
    expect(of(item => item.core === id)).toEqual([1, 2, 2]);
    expect(of(item => !item.core && !item.storey)).toEqual([1]);
  });

  it('une deuxième ouverture sur les marches est refusée, en mots ; rien derrière à l’autre étage : pareil', () => {
    const { plan, shaft } = around('landing');
    const room = roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour'));
    expect(() => rebuiltByPlan(room, { ...plan, doors: [...plan.doors, { ...plan.doors[0]!, id: 'seconde', x: shaft.x + shaft.width, z: shaft.z + shaft.depth / 2 }] })).toThrow(/tomberait sur les marches/);
    const bare = { ...plan, rooms: plan.rooms.filter(item => item.id !== 'est-1') };
    expect(() => moved(floorPlanSchema.parse(bare), shaft.x + shaft.width, shaft.z + shaft.depth / 2)).toThrow();
  });
});

it('les cages d’avant gardent leur dessin : rien ne change sans « shaft »', () => {
  const plan = tower(2);
  const old = floorPlanSchema.parse({ ...plan, stairs: [{ id: 'cage', x: room.x + 1, z: middle[1], direction: '+x', steps: 'switchback', belt: true }] });
  const flights = floorPlanEntities(old).filter(item => item.id.startsWith('plan-stairs-cage-volee-'));
  expect(flights).toHaveLength(3);
  for (const { mechanism } of flights) expect(mechanism).toEqual({ type: 'conveyor', axis: 'x', speed: expect.any(Number), acceleration: 2, on: true, approach: 1.5 });
});

describe('la hauteur change après la pose : ce qui relie les étages suit (docs/256)', () => {
  const change = (plan: FloorPlan, make: (plan: FloorPlan) => { plan: FloorPlan } | { reason: string }) => {
    const made = make(plan);
    if ('reason' in made) throw new Error(made.reason);
    return rebuiltByPlan(roomSchema.parse(floorPlanRoom(plan, 'tour', 'Tour')), made.plan).floorPlan! as FloorPlan;
  };
  const upAndDown = (plan: FloorPlan, climber: Climber, top: number) => {
    const points = route(plan);
    const world = play(plan, climber === 'human' ? 'humanoid' : 'compact', points[0]!);
    walk(world, points);
    expect(world.player[1]).toBeCloseTo(storeyElevation(plan, top), 2);
    walk(world, [...points].reverse());
    expect(world.player[1]).toBeCloseTo(0, 2);
  };

  for (const [kind, climber, side] of [['landing', 'robot', 1], ['landing', 'human', 0], ['around', 'robot', 2], ['around', 'human', 3], ['belt', 'robot', 0]] as const) {
    it(`${kind} ${climber} : la cage s’agrandit du côté libre, R-01 monte et redescend, et elle revient à sa taille`, () => {
      const { plan } = laid(tower(3), kind, climber, 2, SIDES[side][0]);
      const high = change(change(plan, whole => setRoomCeiling(whole, 'salle-0', 4)), whole => setStoreyHeight(whole, 1, 3.2));
      expect(storeyElevation(high, 2)).toBeCloseTo(storeyElevation(plan, 2) + 2, 6);
      // Its opening stays on the same wall, one place for every storey.
      expect(new Set(high.doors.map(door => `${door.x} ${door.z}`)).size).toBe(1);
      upAndDown(high, climber, 2);
      const back = change(change(high, whole => setRoomCeiling(whole, 'salle-0', 2.6)), whole => setStoreyHeight(whole, 1, undefined));
      const shaft = (whole: FloorPlan) => whole.rooms.filter(item => item.core).map(({ x, z, width, depth }) => [x, z, width, depth]);
      expect(shaft(back)).toEqual(shaft(plan));
      upAndDown(back, climber, 2);
    });
  }

  it('une pièce derrière la cage : elle fait un tour de plus dans la même place, ou le dit', () => {
    const { plan, id } = laid(tower(2), 'belt', 'robot', 1);
    const shaft = plan.rooms.find(item => item.core === id)!;
    const behind = floorPlanSchema.parse({ ...plan, rooms: [...plan.rooms, { ...plan.rooms[0]!, id: 'fond', label: 'Fond', storey: 1, x: shaft.x + shaft.width, z: shaft.z, width: 3, depth: shaft.depth }] });
    const high = change(behind, whole => setRoomCeiling(whole, 'salle-0', 4));
    expect(high.rooms.find(item => item.core === id)).toMatchObject({ x: shaft.x, width: shaft.width, depth: shaft.depth });
    expect(high.stairs[0]!.turns).toBe(3);
    upAndDown(high, 'robot', 1);
    expect(change(high, whole => setRoomCeiling(whole, 'salle-0', 2.6)).stairs).toEqual(behind.stairs);
  });

  it('grand escalier droit : sa pièce s’allonge à un bout libre', () => {
    const { plan, id } = laid(tower(3), 'straight', 'robot', 2);
    const before = plan.rooms.find(item => item.core === id)!;
    const high = change(plan, whole => setRoomCeiling(whole, 'salle-0', 4));
    const after = high.rooms.find(item => item.core === id)!;
    expect(Math.max(after.width - before.width, after.depth - before.depth)).toBeGreaterThan(2);
    expect(checkFloorPlan(high)).toEqual([]);
  });

  it('escalier droit dans une pièce : il recule pour arriver dans la pièce du dessus', () => {
    const whole = floorPlanSchema.parse({ ...tower(2), stairs: [{ id: 'escalier-1', x: room.x + 1.5, z: room.z + 1.5, direction: '+x', width: 1, steps: 'human' }] });
    const wide = floorPlanSchema.parse({ ...whole, rooms: whole.rooms.map(item => ({ ...item, width: 8 })) });
    const high = change(wide, all => setRoomCeiling(all, 'salle-0', 3.3));
    expect(high.stairs[0]!.x).toBeLessThan(wide.stairs[0]!.x);
    expect(checkFloorPlan(high)).toEqual([]);
    expect(setRoomCeiling(wide, 'salle-0', 6)).toEqual({ reason: expect.stringContaining('m de marches pour monter') as string });
  });

  it('un plan dont les escaliers tiennent revient tel quel', () => {
    for (const kind of ['landing', 'around', 'belt', 'straight', 'lift'] as const) {
      const { plan } = laid(tower(3), kind, 'robot', 2);
      expect(fittedStairs(plan)).toBe(plan);
    }
  });
});
