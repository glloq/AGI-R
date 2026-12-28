// Lot CONDUITS-17 (docs/117 § 18, greg 2026-12-28) : un conduit part d'un autre partout, près d'un
// point, d'un coin et de sa fin ; une pente trop raide pour être montée est permise, en descente.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { interpretDuct } from '../src/content/floor-plan-ops';
import { DUCT, joinSpots } from '../src/content/floor-plan-ducts';
import { leavePoints } from '../src/content/duct-extrude';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { ductShells } from '../src/rendering/room-mask';

type Point = [number, number];

async function worldOf(plan: FloorPlan, at: [number, number, number], heading: number) {
  const { World } = await import('../src/runtime/world');
  const base = floorPlanRoom(plan, 'conduits', 'Conduits');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  [world.player[0], world.player[1], world.player[2]] = at;
  world.heading = heading;
  return world;
}

describe('partir d’un conduit partout (CONDUITS-17)', () => {
  // Trois points alignés (-3, 0, 3), puis un coin vers +z.
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(14, 12, 3), ducts: [{ id: 'conduit-1', points: [[-4, 0], [0, 0], [3, 0], [3, 4]] }] });
  const branch = (whole: FloorPlan, side: number, at: Point, to: Point) => {
    const left = leavePoints(whole, 'conduit-1', side, at, to);
    if ('reason' in left) return left.reason;
    const made = interpretDuct(whole, [left.start, ...left.added], undefined, undefined, 0, { incline: true, rampless: [true, true] });
    return made.kind === 'duct' ? { start: left.start, plan: made.plan } : made.kind === 'invalid' ? made.reason : made.kind;
  };

  it.each([
    ['sur un point en ligne droite', 0, [0, 0], [0, -3], [0, 0]],
    ['à 10 cm d’un point', 1, [0.1, 0], [0.1, -3], [0.1, 0]],
    ['sur un coin, vers l’extérieur', 1, [3, 0], [3, -3], [3, 0]],
    ['sur un coin, dans l’autre axe', 2, [3, 0], [6, 0], [3, 0]],
    ['tout près de la fin : à une paroi du bout', 2, [3, 3.95], [6, 3.95], [3, 3.65]],
    ['dans le creux du coin : au plus près', 1, [2.9, 0], [2.9, 3], [2.3, 0]],
  ] as [string, number, Point, Point, Point][])('%s', (_, side, at, to, start) => {
    const made = branch(plan, side, at, to);
    expect(made).toMatchObject({ start });
    expect(checkFloorPlan((made as { plan: FloorPlan }).plan)).toEqual([]);
  });

  it('chaque endroit offert est un plan valide, le long de tout le conduit', () => {
    plan.ducts[0]!.points.slice(1).forEach((_, side) => {
      for (const way of [1, -1] as const) for (const [low, high] of joinSpots(plan.ducts[0]!, side, way, plan.ducts)) for (const along of [low, (low + high) / 2, high]) {
        const [at, to]: Point[] = side < 2 ? [[along, 0], [along, way * 2]] : [[3, along], [3 + way * 2, along]];
        const made = branch(plan, side, at!, to!);
        expect(typeof made === 'string' ? `${side} ${way} ${along} : ${made}` : checkFloorPlan(made.plan)).toEqual([]);
      }
    });
  });

  it('deux branches au même coin, une de chaque axe', () => {
    const first = branch(plan, 1, [3, 0], [3, -3]) as { plan: FloorPlan };
    const second = branch(first.plan, 2, [3, 0], [6, 0]);
    expect(typeof second === 'string' ? second : checkFloorPlan(second.plan)).toEqual([]);
  });

  it('jamais sur une pente ni sous son toit relevé', () => {
    const sloped = floorPlanSchema.parse({ ...plan, ducts: [{ id: 'conduit-1', points: [[-4, 0], [0, 0], [3, 0]], levels: [0, 0, 0.6], incline: true }] });
    expect(joinSpots(sloped.ducts[0]!, 0, -1, sloped.ducts)).toEqual([[-3.65, -0.4]]);
    expect(joinSpots(sloped.ducts[0]!, 1, -1, sloped.ducts)).toEqual([]);
  });

  it.each([['sur un coin', 1, [3, 0], [3, -3]], ['près de la fin', 2, [3, 3.9], [6, 3.9]]] as [string, number, Point, Point][])('R-01 passe d’un conduit à l’autre, branché %s', async (_, side, at, to) => {
    const made = branch(plan, side, at, to) as { start: Point; plan: FloorPlan };
    const along = side === 2;
    // De la branche vers le conduit : contre sa paroi d'en face près de la fin, tout droit au coin.
    const world = await worldOf(made.plan, along ? [6.5, 0, made.start[1]] : [3, 0, -3.5], along ? Math.PI / 2 : Math.PI);
    for (let i = 0; i < 300; i++) world.drive(1, 0, 1 / 30);
    if (along) expect(Math.abs(world.player[0] - made.start[0])).toBeLessThan(0.3);
    else expect(world.player[2]).toBeGreaterThan(3);
  });
});

describe('pentes à descendre seulement (CONDUITS-17)', () => {
  /** Un conduit droit : à plat en bas, une pente de `rise` sur `run`, à plat en haut. */
  const steep = (rise: number, run: number) => floorPlanSchema.parse({
    ...singleRoomPlan(14, 8, 5),
    ducts: [{ id: 'conduit-1', points: [[-5, 0], [-2.35, 0], [-1.65 + run, 0], [4, 0]], levels: [0, 0, rise, rise], incline: true, capped: [false, true] }],
  });
  const run = async (rise: number, length: number, down: boolean) => {
    const world = await worldOf(steep(rise, length), down ? [3, rise, 0] : [-5.6, 0, 0], down ? Math.PI / 2 : -Math.PI / 2);
    let highest = -1;
    for (let i = 0; i < 600; i++) {
      world.drive(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
    }
    return { highest, x: world.player[0], y: world.player[1] };
  };

  it.each([[0.7, 1], [1, 1], [1.8, 1], [2.4, 0.8]])('%s m sur %s m : R-01 descend jusqu’au bout, et ne remonte pas', async (rise, length) => {
    expect(checkFloorPlan(steep(rise, length))).toEqual([]);
    const ramp = floorPlanEntities(steep(rise, length)).find(item => item.id === 'plan-duct-conduit-1-climb-2')!;
    expect(ramp).toMatchObject({ shape: 'ramp', open: true, physics: { material: 'oily' } });
    expect(ramp.label).toContain('Pente à descendre');
    const down = await run(rise, length, true);
    expect(down.x).toBeLessThan(-5);
    expect(down.y).toBeLessThan(0.01);
    expect((await run(rise, length, false)).highest).toBeLessThan(rise * 0.7);
  });

  it('son toit garde la hauteur du conduit, mesurée d’équerre au sol', () => {
    const boxes = ductShells(floorPlanEntities(steep(2.4, 0.8)));
    const slope = boxes.find(box => box.lean && box.lean.bottom > 1 && box.lean.top > 0)!;
    const grade = 3;
    expect((slope.top - slope.bottom) / Math.sqrt(1 + grade * grade)).toBeGreaterThan(DUCT.height * 0.85);
  });

  it('au-delà de 3 m par mètre : refus', () => {
    expect(checkFloorPlan(steep(2.6, 0.8)).join(' ')).toContain('trop raide');
  });
});
