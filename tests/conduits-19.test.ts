// Lot CONDUITS-19 (docs/117 § 20, greg 2026-12-28 « Ok pour les 3 premiers points ») : une gaine qui
// traverse les étages, une branche et une gaine qui partent d'une partie en pente.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { interpretDuct, removeDuct } from '../src/content/floor-plan-ops';
import { layShaft, leadShaft, pulledShaft, shaftPlace, shaftStart, storeyAt } from '../src/content/duct-shaft';
import { landingOn, layLanding } from '../src/content/duct-landing';
import { branchPoints, openFace, type DuctFace } from '../src/content/duct-extrude';
import { ductLevels, levelAlong } from '../src/content/floor-plan-ducts';
import { storeyCount, storeyElevation, storeyPlan, withStorey } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

type Shape = Record<string, unknown>;
const look = { walls: { material: 'plaster' }, floor: { material: 'concrete' }, ceiling: { material: 'concrete' } };
const tower = (ducts: Shape[], storeys = 2) => floorPlanSchema.parse({
  version: 1, height: 3, doors: [], storeys: Array.from({ length: storeys }, (_, index) => ({ label: index ? `Étage ${index}` : 'Rez-de-chaussée', height: 3 })),
  rooms: Array.from({ length: storeys }, (_, index) => ({ id: `piece-${index}`, label: `Pièce ${index}`, ...look, x: -5, z: -5, width: 10, depth: 10, ...(index ? { storey: index } : {}) })),
  ducts,
});
const long = { points: [[-3, 0], [3, 0]], capped: [true, true], rampless: [true, true] };
const across = { ...long, points: [[0, -3], [0, 3]] };
const floorsAt = (plan: FloorPlan, x: number, z: number) => floorPlanEntities(plan)
  .filter(item => (item.structure === 'floor' || item.structure === 'ceiling') && item.position[1] < storeyElevation(plan, storeyCount(plan) - 1) + 1 && !item.id.startsWith('plan-duct-'))
  .flatMap(item => (item.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }]).filter(box => [[0, x], [2, z]].every(([k, at]) => {
    const low = item.position[k!]! - item.size[k!]! / 2;
    return at! > low + item.size[k!]! * box.min[k!]! && at! < low + item.size[k!]! * box.max[k!]!;
  })).map(() => item.id));

describe('gaine entre deux étages (CONDUITS-19)', () => {
  const down = tower([{ id: 'haut', storey: 1, ...long, openings: [{ side: 0, at: 3, face: 'bottom', length: 0.6, shaft: 2.7, to: 'bas' }] }, { id: 'bas', ...across }]);
  const up = tower([{ id: 'haut', storey: 1, ...long }, { id: 'bas', ...across, openings: [{ side: 0, at: 3, face: 'top', length: 0.6, shaft: 2.7, to: 'haut' }] }]);

  it.each([['vers le bas', down], ['vers le haut', up]])('%s : perce le plafond et le sol, et R-01 tombe d’un étage à l’autre dedans', async (_, whole) => {
    expect(checkFloorPlan(whole)).toEqual([]);
    expect(floorsAt(whole, 2, 2).length).toBeGreaterThan(1);
    expect(floorsAt(whole, 0.1, 0.1)).toEqual(['plan-floor-piece-0']);
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(whole, 'gaine', 'Gaine');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    [world.player[0], world.player[1], world.player[2]] = [2, 3.16, 0];
    world.heading = Math.PI / 2;
    for (let i = 0; i < 300; i++) world.drive(1, 0, 1 / 30);
    expect(world.player[1]).toBeLessThan(0.05);
    expect(Math.abs(world.player[0])).toBeLessThan(0.3);
    world.heading = Math.PI;
    for (let i = 0; i < 240; i++) world.drive(1, 0, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(2);
  });

  it('ferme la gaine de tous les côtés dans l’épaisseur des étages', () => {
    for (const whole of [down, up]) {
      const boxes = floorPlanEntities(whole).filter(item => item.id.startsWith('plan-duct-') && item.solid).flatMap(item => (item.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }])
        .map(box => [0, 1, 2].map(k => [0, 1].map(end => item.position[k]! + item.size[k]! * ((end ? box.max : box.min)[k]! - 0.5)))));
      for (const [x, z] of [[0.325, 0], [-0.325, 0], [0, 0.325], [0, -0.325]] as const) for (const y of [0.4, 1.5, 2.95, 3.05, 3.12]) {
        expect(boxes.some(([bx, by, bz]) => x > bx![0]! && x < bx![1]! && y > by![0]! && y < by![1]! && z > bz![0]! && z < bz![1]!), `${x} ${y} ${z}`).toBe(true);
      }
    }
  });

  it('traverse trois étages d’un coup', () => {
    const whole = tower([{ id: 'haut', storey: 2, ...long, openings: [{ side: 0, at: 3, face: 'bottom', length: 0.6, shaft: 5, to: 'bas' }] }, { id: 'bas', ...across }], 3);
    expect(checkFloorPlan(whole)).toEqual([]);
    expect(floorsAt(whole, 0.1, 0.1)).toEqual(['plan-floor-piece-0']);
  });

  it('suit un étage recopié ou vidé, et le conduit retiré', () => {
    const bare = storeyPlan(down, 0);
    expect(checkFloorPlan(storeyPlan(down, 1), true)).toEqual([]);
    expect(withStorey(down, 0, bare).ducts.find(item => item.id === 'haut')!.openings?.[0]?.to).toBe('bas');
    expect(withStorey(down, 0, { ...bare, ducts: [] }).ducts[0]!.openings ?? []).toEqual([]);
    expect(removeDuct(down, 'bas').ducts[0]!.openings ?? []).toEqual([]);
  });

  it('se tire au-delà du plafond ou du sol, et ne finit jamais dedans', () => {
    const bare = tower([{ id: 'haut', storey: 1, ...long }, { id: 'bas', ...across }]);
    const [high, low] = [bare.ducts[0]!, bare.ducts[1]!];
    expect(pulledShaft(bare, shaftPlace(high, 0, [0, 0])!, -1)).toMatchObject({ opening: { face: 'bottom' }, stands: true });
    expect(pulledShaft(bare, shaftPlace(high, 0, [0, 0])!, -Infinity)).toMatchObject({ opening: { to: 'bas' }, stands: true });
    expect(pulledShaft(bare, shaftPlace(low, 0, [0, 0])!, 2.7)).toMatchObject({ opening: { face: 'top', to: 'haut' } });
    for (let by = 0.2; by < 7; by += 0.1) for (const [spot, way] of [[shaftPlace(low, 0, [0, 2])!, 1], [shaftPlace(high, 0, [2, 0])!, -1]] as const) {
      const shaft = pulledShaft(bare, spot, way * by);
      if (!shaft || !shaft.stands) continue;
      const laid = layShaft(bare, spot.id, shaft.opening);
      expect('reason' in laid ? laid.reason : '', `${spot.id} ${by}`).toBe('');
    }
  });

  it('mène un conduit neuf à l’autre étage', () => {
    for (const [id, by] of [['haut', -3], ['bas', 2.8]] as const) {
      const bare = tower([{ id, ...(id === 'haut' ? { storey: 1 } : {}), ...across }]);
      const duct = bare.ducts[0]!;
      const spot = shaftPlace(duct, 0, [0, 0])!;
      const shaft = pulledShaft(bare, spot, by)!;
      const to = storeyAt(bare, duct.storey ?? 0, shaft.level);
      expect(to).toEqual({ storey: id === 'haut' ? 0 : 1, level: 0 });
      const made = leadShaft(bare, id, shaft.opening, [shaftStart(duct, spot.at, [3, 0]), [3, 0]], [to.level, to.level], { incline: true, rampless: [true, true] }, {}, to.storey);
      expect('reason' in made ? made.reason : made.plan.ducts.map(item => item.storey ?? 0)).toEqual(id === 'haut' ? [1, 0] : [0, 1]);
    }
  });
});

describe('départ depuis une pente (CONDUITS-19)', () => {
  const slope = (points: number[][] = [[-4.5, 0], [4.5, 0]], levels = [0, 2], extra: Shape = {}) => floorPlanSchema.parse({ ...singleRoomPlan(12, 10, 5), ducts: [{ id: 'pente', points, levels, incline: true, capped: [true, true], rampless: [true, true], ...extra }] });

  it('creuse un palier à plat où l’on clique, les deux pentes gardant la même raideur', () => {
    for (const levels of [[0, 2], [2, 0]]) {
      const whole = slope(undefined, levels);
      const landing = landingOn(whole.ducts[0]!, 0, [1, 0.2])!;
      if ('reason' in landing) throw new Error(landing.reason);
      expect(landing.at).toEqual([1, 0]);
      const made = layLanding(whole, landing);
      if ('reason' in made) throw new Error(made.reason);
      const duct = made.plan.ducts[0]!;
      expect(checkFloorPlan(made.plan)).toEqual([]);
      expect(duct.points).toHaveLength(4);
      const [, p, q] = duct.points;
      const run = (from: number, to: number) => Math.abs(ductLevels(duct)[to]! - ductLevels(duct)[from]!) / (Math.abs(duct.points[to]![0] - duct.points[from]![0]) - 0.68);
      expect(run(0, 1)).toBeCloseTo(run(2, 3), 2);
      expect(p![0] < 1 && q![0] > 1).toBe(true);
    }
  });

  it('garde le reste du conduit à sa place', () => {
    const whole = slope([[-4.5, 3], [-4.5, 0], [4.5, 0], [4.5, 3]], [0, 0, 2, 2], { slick: [1], beltSides: [1, 0.5, 2], belt: 1, fans: [2], openings: [{ side: 0, at: 1.5, face: 'top', length: 0.6 }] });
    const landing = landingOn(whole.ducts[0]!, 1, [0, 0])!;
    const made = 'reason' in landing ? landing : layLanding(whole, landing);
    if ('reason' in made) throw new Error(made.reason);
    expect(made.plan.ducts[0]).toMatchObject({ slick: [1, 2, 3], beltSides: [1, 0.5, 0.5, 0.5, 2], fans: [4], openings: [{ side: 0, at: 1.5 }] });
  });

  it.each([1, -1] as const)('une branche tirée d’une pente (côté %s) la rejoint, et R-01 passe de l’une à l’autre', async way => {
    const whole = slope();
    const face = openFace(whole, { id: 'pente', kind: 'side', index: 0, anchor: [0, 0], normal: [0, way], level: 1, base: 0, distance: 1 } as DuctFace);
    const points = branchPoints(whole, face, 3)!;
    expect(points).toEqual([[0, way * 3], [0, 0]]);
    const made = layLanding(whole, face.landing!);
    if ('reason' in made) throw new Error(made.reason);
    const branch = interpretDuct(made.plan, points, undefined, undefined, 0, { incline: true, rampless: [true, true], levels: points.map(() => face.level) });
    if (branch.kind !== 'duct') throw new Error(JSON.stringify(branch));
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(branch.plan, 'p', 'P');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    [world.player[0], world.player[1], world.player[2]] = [0, face.level, way * 2.4];
    world.heading = way > 0 ? 0 : Math.PI;
    for (let i = 0; i < 400 && Math.abs(world.player[2]) > 0.02; i++) world.drive(0.5, 0, 1 / 30);
    expect(Math.abs(world.player[2])).toBeLessThan(0.1);
    // Il remonte la pente jusqu'en haut.
    for (const [heading, reach] of [[-Math.PI / 2, 4], [Math.PI / 2, -4]] as const) {
      world.heading = heading;
      for (let i = 0; i < 700; i++) world.drive(1, 0, 1 / 30);
      expect(world.player[0] * Math.sign(reach), String(heading)).toBeGreaterThan(3.5);
    }
  });

  it('une gaine vers le haut ou vers le bas part du même palier', () => {
    const whole = slope(undefined, [1, 3]);
    const landing = landingOn(whole.ducts[0]!, 0, [0, 0])!;
    const made = 'reason' in landing ? landing : layLanding(whole, landing);
    if ('reason' in made) throw new Error(made.reason);
    for (const by of [1, -0.8]) {
      const spot = shaftPlace(made.plan.ducts[0]!, 1, [0, 0])!;
      expect(spot.at).toEqual([0, 0]);
      expect(spot.level).toBeCloseTo(levelAlong(made.plan.ducts[0]!, 1, 0));
      const laid = layShaft(made.plan, 'pente', pulledShaft(made.plan, spot, by)!.opening);
      expect('reason' in laid ? laid.reason : '').toBe('');
    }
  });

  it('dit pourquoi quand la pente est trop courte ou deviendrait trop raide', () => {
    const reason = (points: number[][], levels: number[]) => { const found = landingOn(slope(points, levels).ducts[0]!, 0, [0, 0]); return found && 'reason' in found ? found.reason : ''; };
    expect(reason([[-1.2, 0], [1.2, 0]], [0, 0.5])).toContain('trop courte');
    expect(reason([[-2.5, 0], [2.5, 0]], [0, 2.4])).toContain('trop raide');
    expect(landingOn(slope([[-2, 0], [2, 0]], [1, 1]).ducts[0]!, 0, [0, 0])).toBeUndefined();
  });

  it('tient partout sur la pente, à toutes les largeurs', () => {
    for (const width of [0.5, 0.6, 0.9, 1.2]) for (const x of [-4.4, -2, 0, 2.3, 4.4]) for (const levels of [[1, 2.5], [2.5, 1]]) {
      const whole = slope(undefined, levels, { width });
      const landing = landingOn(whole.ducts[0]!, 0, [x, 0])!;
      const made = 'reason' in landing ? landing : layLanding(whole, landing);
      if ('reason' in made) throw new Error(`${width} ${x} ${made.reason}`);
      const duct = made.plan.ducts[0]!;
      const face = openFace(whole, { id: 'pente', kind: 'side', index: 0, anchor: [x, 0], normal: [0, 1], level: 1, base: 0, distance: 1 } as DuctFace);
      const points = branchPoints(whole, face, 2.5)!;
      const branch = interpretDuct(made.plan, points, undefined, undefined, 0, { incline: true, width, rampless: [true, true], levels: points.map(() => face.level) });
      expect(branch.kind === 'duct' ? '' : JSON.stringify(branch), `${width} ${x}`).toBe('');
      expect(shaftPlace(duct, 1, [x, 0]), `${width} ${x}`).toBeTruthy();
    }
  });
});
