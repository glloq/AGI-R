// Cage d'escalier du tank (lot ES-3, docs/74, greg 2026-12-10) : spirale ou lacets, montée par le tank.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { CAGE, cageShape } from '../src/content/floor-plan-cages';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { intersection } from '../src/content/plan-rects';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { staticEntity } from '../src/content/static-entity';

function twoStoreys(cage: Record<string, unknown>): FloorPlan {
  const ground = floorPlanSchema.parse(singleRoomPlan(8, 6));
  const room = ground.rooms[0]!;
  return floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [room, { ...room, id: 'haut', label: 'Haut', storey: 1 }],
    stairs: [{ id: 'cage', x: room.x + 1, z: room.z + 3, direction: '+x', ...cage }],
  });
}

describe('cage d’escalier du tank (ES-3)', () => {
  for (const [kind, turns, flights] of [['spiral', 2, 8], ['spiral', 3, 12], ['spiral', 4, 16], ['switchback', 2, 3], ['switchback', 1, 2], ['switchback', 4, 5]] as const) {
    it(`${kind}, ${turns} : ${flights} volées à pente 1/2 au plus, sans chevauchement, dans la pièce`, () => {
      const plan = twoStoreys({ steps: kind, turns });
      expect(checkFloorPlan(plan)).toEqual([]);
      const rise = storeyElevation(plan, 1);
      const shape = cageShape(plan.stairs[0]!, rise);
      expect(shape.flights).toHaveLength(flights);
      for (const flight of shape.flights) {
        const [run, across] = flight.slope[1] === 'x' ? [flight.rect.width, flight.rect.depth] : [flight.rect.depth, flight.rect.width];
        expect(flight.rise / run).toBeLessThanOrEqual(CAGE.slope + 1e-9);
        expect(across).toBeCloseTo(CAGE.lane, 6);
      }
      // Flights and landings at the same height never overlap; one above another leaves room under it.
      const parts = [...shape.flights.map(item => ({ rect: item.rect, low: item.bottom, high: item.bottom + item.rise })), ...shape.landings.map(item => ({ rect: item.rect, low: item.top - CAGE.landing, high: item.top }))];
      parts.forEach((a, i) => parts.slice(i + 1).forEach(b => {
        const common = intersection(a.rect, b.rect);
        if (!common || common.width < 1e-3 || common.depth < 1e-3) return;
        expect(Math.max(b.low - a.high, a.low - b.high)).toBeGreaterThan(0.5);
      }));
      expect(shape.landings.at(-1)!.top).toBeCloseTo(rise, 6);
      const entities = floorPlanEntities(plan);
      // Every entity valid (12 colliders at most), the stairwell in a few of them.
      expect(() => roomSchema.parse(floorPlanRoom(plan, 'cage', 'Cage'))).not.toThrow();
      expect(entities.filter(item => item.id.startsWith('plan-stairs-cage-volee-'))).toHaveLength(flights);
      const ids = entities.map(item => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  }

  it('refusée si elle dépasse de la pièce', () => {
    const plan = twoStoreys({ steps: 'spiral', direction: '-x' });
    expect(checkFloorPlan(plan).some(problem => problem.includes('la cage'))).toBe(true);
  });

  for (const kind of ['spiral', 'switchback'] as const) {
    it(`joué : le tank replié monte la cage en ${kind === 'spiral' ? 'spirale' : 'lacets'} jusqu’à l’étage`, () => {
      const plan = twoStoreys({ steps: kind });
      const made = floorPlanRoom(plan, 'cage', 'Cage');
      const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact'], start: 'compact' } } }));
      const shape = cageShape(plan.stairs[0]!, storeyElevation(plan, 1));
      // Up each flight along its middle line, from just before its foot to the middle of the landing at its head.
      const route: [number, number][] = [[plan.stairs[0]!.x - 0.1, plan.stairs[0]!.z]];
      for (const flight of shape.flights) {
        const { rect } = flight;
        const [x0, x1, z0, z1] = [rect.x, rect.x + rect.width, rect.z, rect.z + rect.depth];
        const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
        const ends = { '+x': [[x0 - 0.15, mz], [x1 + 0.3, mz]], '-x': [[x1 + 0.15, mz], [x0 - 0.3, mz]], '+z': [[mx, z0 - 0.15], [mx, z1 + 0.3]], '-z': [[mx, z1 + 0.15], [mx, z0 - 0.3]] }[flight.slope] as [number, number][];
        route.push(...ends);
      }
      route.push([shape.top[0], shape.top[1]]);
      world.player[0] = route[0]![0];
      world.player[2] = route[0]![1];
      if (process.env.DEBUG_CAGE) console.log(JSON.stringify(route), JSON.stringify(shape.flights));
      for (const [tx, tz] of route.slice(1)) {
        for (let i = 0; i < 600; i++) {
          const dx = tx - world.player[0];
          const dz = tz - world.player[2];
          const d = Math.hypot(dx, dz);
          if (d < 0.05) break;
          world.step(dx / d, dz / d, 1 / 30);
        }
        if (process.env.DEBUG_CAGE) console.log(tx, tz, world.player.map(v => v.toFixed(2)).join(' '));
      }
      expect(world.player[1]).toBeCloseTo(storeyElevation(plan, 1), 2);
    });
  }
  it('repli automatique (ES-4) : E devant l’entrée replie le tank debout, et le redresse une fois sorti', () => {
    const plan = twoStoreys({ steps: 'spiral' });
    const made = floorPlanRoom(plan, 'cage', 'Cage');
    const make = (autoFold?: false) => new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall', ...(autoFold === false ? { autoFold } : {}) } } }));
    const world = make();
    const [x, z] = [plan.stairs[0]!.x - 0.25, plan.stairs[0]!.z];
    world.player[0] = x;
    world.player[2] = z;
    // Facing away: nothing; facing the way in: fold up.
    world.step(-1, 0, 1 / 60);
    world.player[0] = x;
    expect(world.foldOffer()).toBeUndefined();
    world.step(1, 0, 1 / 60);
    world.player[0] = x;
    expect(world.foldOffer()).toBe('compact');
    expect(world.apply({ type: 'fold' })).toBe(true);
    expect(world.body.mode).toBe('compact');
    // Inside the stairwell: no standing up.
    world.player[0] = x + 0.6;
    expect(world.foldOffer()).toBeUndefined();
    // Out again, facing out: stands up as it was.
    world.player[0] = x;
    world.step(-1, 0, 1 / 60);
    expect(world.foldOffer()).toBe('tall');
    expect(world.apply({ type: 'fold' })).toBe(true);
    expect(world.body.mode).toBe('tall');
    // Turned off for a puzzle.
    const puzzle = make(false);
    puzzle.player[0] = x;
    puzzle.player[2] = z;
    puzzle.step(1, 0, 1 / 60);
    puzzle.player[0] = x;
    expect(puzzle.foldOffer()).toBeUndefined();
  });
  it('tapis roulant (ES-5) : sur une volée, le tank immobile est porté vers le haut', () => {
    const plan = twoStoreys({ steps: 'spiral', belt: true });
    const made = floorPlanRoom(plan, 'cage', 'Cage');
    expect(made.entities.filter(item => item.mechanism?.type === 'conveyor')).toHaveLength(8);
    const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact'], start: 'compact' } } }));
    const flight = cageShape(plan.stairs[0]!, storeyElevation(plan, 1)).flights[0]!;
    world.player[0] = flight.rect.x - 0.25;
    world.player[2] = flight.rect.z + flight.rect.depth / 2;
    // Drives onto the foot of the flight, then stops: the belt goes on carrying it up.
    for (let i = 0; i < 9; i++) world.step(1, 0, 1 / 30);
    const reached = world.player[0];
    for (let i = 0; i < 60; i++) world.step(0, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(reached + 0.3);
    expect(world.player[1]).toBeGreaterThan(0.25);
  });
  it('lacets à tapis (greg 2026-12-11) : des rampes sous la bande ; montée portée, tapis arrêtés le tank glisse en arrière', () => {
    const plan = twoStoreys({ steps: 'switchback', belt: true });
    const made = floorPlanRoom(plan, 'cage', 'Cage');
    const flights = made.entities.filter(item => item.id.startsWith('plan-stairs-cage-volee-'));
    expect(flights.map(item => item.shape)).toEqual(['ramp', 'ramp', 'ramp']);
    const shape = cageShape(plan.stairs[0]!, storeyElevation(plan, 1));
    const flight = shape.flights[0]!;
    const play = (on: boolean) => {
      const room = roomSchema.parse({
        ...made, settings: { ...made.settings, robotModes: { allowed: ['compact'], start: 'compact' } },
        entities: made.entities.map(item => item.mechanism?.type === 'conveyor' ? { ...item, mechanism: { ...item.mechanism, on } } : item),
      });
      const world = new World(room);
      world.player[0] = flight.rect.x - 0.3;
      world.player[2] = flight.rect.z + flight.rect.depth / 2;
      // Its tracks drive it up (+x) for 3.3 s: running, it gets up; stopped, it starts up then slides back down.
      world.heading = -Math.PI / 2;
      let highest = 0;
      let back = Infinity;
      for (let i = 0; i < 100; i++) {
        world.drive(1, 0, 1 / 30);
        if (world.player[1] > highest) [highest, back] = [world.player[1], world.player[1]];
        back = Math.min(back, world.player[1]);
      }
      return { highest, back, y: world.player[1] };
    };
    const running = play(true);
    expect(running.y).toBeGreaterThan(0.9);
    const stopped = play(false);
    // Up some 30 cm, then back down to the foot, the tracks still driving.
    expect(stopped.highest).toBeGreaterThan(0.15);
    expect(stopped.highest).toBeLessThan(0.5);
    expect(stopped.back).toBeLessThan(0.02);
  });
  it('lacets : à l’étage, l’autre couloir a un sol, un garde-corps de 1,5 m et un passage ouvert, la sortie s’ouvre sur toute la largeur', () => {
    const plan = twoStoreys({ steps: 'switchback', belt: true });
    const rise = storeyElevation(plan, 1);
    const shape = cageShape(plan.stairs[0]!, rise);
    expect(shape.deck).toBeDefined();
    expect(shape.deck!.top).toBeCloseTo(rise, 6);
    // The way out spans both lanes and the divider.
    expect(Math.min(shape.exit.width, shape.exit.depth)).toBeCloseTo(CAGE.wall, 6);
    expect(Math.max(shape.exit.width, shape.exit.depth)).toBeCloseTo(2 * CAGE.lane + CAGE.divider, 6);
    const entities = floorPlanEntities(plan);
    const walls = entities.find(item => item.id === 'plan-stairs-cage-murs')!;
    // Walls of 1.5 m and a lid over them (greg 2026-12-12).
    expect(walls.position[1] + walls.size[1] / 2).toBeCloseTo(rise + CAGE.guard + CAGE.roof, 4);
    // An open way from that floor onto the storey: no wall box above the floor across it.
    const passage = shape.passage!;
    expect(Math.max(passage.width, passage.depth)).toBeCloseTo(CAGE.passage, 6);
    const [x0, y0, z0] = [walls.position[0] - walls.size[0] / 2, walls.position[1] - walls.size[1] / 2, walls.position[2] - walls.size[2] / 2];
    const across = walls.colliders!.map(item => ({
      x: x0 + item.min[0] * walls.size[0], z: z0 + item.min[2] * walls.size[2], width: (item.max[0] - item.min[0]) * walls.size[0], depth: (item.max[2] - item.min[2]) * walls.size[2],
      low: y0 + item.min[1] * walls.size[1], high: y0 + item.max[1] * walls.size[1],
    })).filter(item => item.high > rise + 0.1 && item.low < rise + CAGE.guard - 1e-3 && (intersection(item, passage)?.width ?? 0) > 1e-3 && (intersection(item, passage)?.depth ?? 0) > 1e-3);
    expect(across).toEqual([]);
    const landings = entities.find(item => item.id === 'plan-stairs-cage-paliers')!;
    expect(landings.colliders).toHaveLength(4);
    // A spiral, without a floor, is closed the same: walls of 1.5 m and a lid.
    const spiral = twoStoreys({ steps: 'spiral' });
    expect(cageShape(spiral.stairs[0]!, rise).deck).toBeUndefined();
    const ring = floorPlanEntities(spiral).find(item => item.id === 'plan-stairs-cage-murs')!;
    expect(ring.position[1] + ring.size[1] / 2).toBeCloseTo(rise + CAGE.guard + CAGE.roof, 4);
  });
  it('fermée (greg 2026-12-12) : l’entrée est une porte, pas une fente jusqu’à l’étage ; un couvercle, sauf sous une autre cage', () => {
    const plan = twoStoreys({ steps: 'switchback', belt: true });
    const rise = storeyElevation(plan, 1);
    const shape = cageShape(plan.stairs[0]!, rise);
    const walls = floorPlanEntities(plan).find(item => item.id === 'plan-stairs-cage-murs')!;
    const boxes = walls.colliders!.map(item => {
      const [x0, y0, z0] = [0, 1, 2].map(k => walls.position[k]! - walls.size[k]! / 2);
      return {
        rect: { x: x0! + item.min[0] * walls.size[0], z: z0! + item.min[2] * walls.size[2], width: (item.max[0] - item.min[0]) * walls.size[0], depth: (item.max[2] - item.min[2]) * walls.size[2] },
        low: y0! + item.min[1] * walls.size[1], high: y0! + item.max[1] * walls.size[1],
      };
    });
    expect(walls.colliders!.length).toBeLessThanOrEqual(12);
    // Over the way in, the wall from the door's head up to the floor above.
    const over = boxes.filter(item => (intersection(item.rect, shape.entrance)?.width ?? 0) > 1e-3 && (intersection(item.rect, shape.entrance)?.depth ?? 0) > 1e-3 && item.low > 0.1 && item.low < rise - 0.01);
    expect(over).toHaveLength(1);
    expect(over[0]!.low).toBeCloseTo(CAGE.door, 3);
    expect(over[0]!.high).toBeCloseTo(rise, 3);
    // The lid covers the whole cage.
    const lid = boxes.find(item => item.low > rise + CAGE.guard - 1e-3)!;
    expect(lid.rect.width * lid.rect.depth).toBeCloseTo(shape.rect.width * shape.rect.depth, 4);
    // A cage stacked over it on the storey above: no lid, the climb goes on.
    const three = floorPlanSchema.parse({
      ...plan, storeys: [...plan.storeys!, { label: 'Deuxième' }],
      rooms: [...plan.rooms, { ...plan.rooms[1]!, id: 'haut2', label: 'Haut 2', storey: 2 }],
      stairs: [...plan.stairs, { ...plan.stairs[0]!, id: 'cage2', storey: 1 }],
    });
    const lower = floorPlanEntities(three).find(item => item.id === 'plan-stairs-cage-murs')!;
    expect(lower.colliders!.length).toBe(walls.colliders!.length - 1);
  });
  it('budget : les volées à tapis restent du décor fusionné (seule la bande défile), murs dans la finition de la pièce', () => {
    const plan = twoStoreys({ steps: 'switchback', belt: true });
    const entities = floorPlanEntities(plan);
    const flights = entities.filter(item => item.id.startsWith('plan-stairs-cage-volee-'));
    expect(flights.every(item => item.mechanism?.type === 'conveyor' && staticEntity(item))).toBe(true);
    const walls = entities.find(item => item.id === 'plan-stairs-cage-murs')!;
    expect(walls.surface?.material).toBe(plan.rooms[0]!.walls.material);
  });
});
