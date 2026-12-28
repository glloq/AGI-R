// Lot CONDUITS-18 (docs/117 § 19, greg 2026-12-28 « faire des conduits vers le haut ou vers le bas ») :
// une gaine droite sur une ouverture d'un conduit, vers le haut ou vers le bas, jusqu'à un autre conduit.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ductShafts } from '../src/content/floor-plan-ducts';
import { removeDuct } from '../src/content/floor-plan-ops';
import { layShaft, leadShaft, pulledShaft, shaftPlace, shaftStart } from '../src/content/duct-shaft';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { ductShells } from '../src/rendering/room-mask';

type Shape = Record<string, unknown>;
const plan = (high: Shape, low: Shape = {}) => floorPlanSchema.parse({
  ...singleRoomPlan(12, 10, 5),
  ducts: [
    { id: 'haut', points: [[-0.35, 0], [4, 0]], levels: [2.5, 2.5], capped: [true, true], ...high },
    { id: 'bas', points: [[0, -3], [0, 3]], light: true, rampless: [true, true], ...low },
  ],
});
/** Le conduit du haut mène à celui du bas, sous son premier bout. */
const down = plan({ openings: [{ side: 0, at: 0.35, face: 'bottom', length: 0.6, shaft: 1, to: 'bas' }] });
/** Le même passage, tenu par le conduit du bas. */
const up = plan({}, { openings: [{ side: 0, at: 3, face: 'top', length: 0.6, shaft: 1, to: 'haut' }] });

describe('gaines verticales (CONDUITS-18)', () => {
  it.each([['vers le bas', down], ['vers le haut', up]])('%s : le plan est valide, et R-01 y tombe d’un conduit à l’autre, replié', async (_, whole) => {
    expect(checkFloorPlan(whole)).toEqual([]);
    const { World } = await import('../src/runtime/world');
    const base = floorPlanRoom(whole, 'gaine', 'Gaine');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    [world.player[0], world.player[1], world.player[2]] = [3, 2.5, 0];
    world.heading = Math.PI / 2;
    for (let i = 0; i < 240; i++) world.drive(1, 0, 1 / 30);
    expect(world.player[1]).toBeLessThan(0.05);
    expect(Math.abs(world.player[0])).toBeLessThan(0.3);
    // Il repart dans le conduit du bas.
    world.heading = Math.PI;
    for (let i = 0; i < 240; i++) world.drive(1, 0, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(2.5);
  });

  it('suit le conduit qu’elle rejoint quand il change de hauteur, et le dit quand il n’est plus là', () => {
    const at = (levels: number[], points = [[0, -3], [0, 3]]) => ({ ...down, ducts: [down.ducts[0]!, { ...down.ducts[1]!, levels, points: points as [number, number][] }] });
    expect(ductShafts(down.ducts[0]!, down.ducts)[0]).toMatchObject({ low: 0.39, high: 2.5 });
    const raised = at([1, 1]);
    expect(checkFloorPlan(raised)).toEqual([]);
    expect(ductShafts(raised.ducts[0]!, raised.ducts)[0]!.low).toBeCloseTo(1.39);
    expect(checkFloorPlan(at([0, 0], [[3, -3], [3, 3]])).join()).toContain('n’arrive plus');
  });

  it('refuse un plafond, un sol trop près, et part avec le conduit qu’elle rejoignait', () => {
    const alone = (opening: Shape) => floorPlanSchema.parse({ ...plan({ openings: [{ side: 0, at: 2, length: 0.6, ...opening }] }), ducts: [plan({ openings: [{ side: 0, at: 2, length: 0.6, ...opening }] }).ducts[0]] });
    expect(checkFloorPlan(alone({ face: 'bottom', shaft: 1.5 }))).toEqual([]);
    expect(checkFloorPlan(alone({ face: 'bottom', shaft: 2.3 })).join()).toContain('du sol');
    expect(checkFloorPlan(alone({ face: 'top', shaft: 1 }))).toEqual([]);
    expect(checkFloorPlan(alone({ face: 'top', shaft: 4 })).join()).toContain('plafond');
    expect(removeDuct(down, 'bas').ducts[0]!.openings ?? []).toEqual([]);
  });

  it('quatre parois, sans jour entre les deux conduits', () => {
    const boxes = floorPlanEntities(down).filter(item => item.id.startsWith('plan-duct-haut-') && item.solid).flatMap(item => (item.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }])
      .map(box => [0, 1, 2].map(k => [0, 1].map(end => item.position[k]! + item.size[k]! * ((end ? box.max : box.min)[k]! - 0.5)))));
    for (const [x, z] of [[0.325, 0], [-0.325, 0], [0, 0.325], [0, -0.325], [0.325, 0.325]] as const) for (const y of [0.4, 1.5, 2.44]) {
      expect(boxes.some(([bx, by, bz]) => x > bx![0]! && x < bx![1]! && y > by![0]! && y < by![1]! && z > bz![0]! && z < bz![1]!), `${x} ${y} ${z}`).toBe(true);
    }
  });

  it('fermée à la lumière comme le reste du conduit', () => {
    const shells = ductShells(floorPlanRoom(down, 'g', 'G').entities);
    expect(shells.some(box => box.duct === 'haut' && box.bottom < 0.5 && box.top > 2.4)).toBe(true);
  });
});

describe('lampe d’un conduit sous une gaine (CONDUITS-18)', () => {
  it('s’écarte de l’ouverture', () => {
    const lamp = floorPlanEntities(down).find(item => item.id === 'plan-duct-bas-light-1')!;
    expect(Math.abs(lamp.position[2]) - lamp.size[2] / 2).toBeGreaterThan(0.3);
    expect(lamp.position[0]).toBe(0);
  });
});

describe('tirer une gaine d’un conduit (CONDUITS-18)', () => {
  const bare = plan({ openings: undefined });
  const [high, low] = bare.ducts as [typeof bare.ducts[0], typeof bare.ducts[0]];

  it('se pose sur une partie à plat, loin de ses bouts, jamais sur une pente', () => {
    expect(shaftPlace(low!, 0, [0.1, -2.95])).toMatchObject({ side: 0, at: [0, -2.65], along: 0.35, level: 0, roof: 0.39 });
    expect(shaftPlace({ ...low!, levels: [0, 1] }, 0, [0, 0])).toBeUndefined();
  });

  it('s’arrête où on la lâche, ou au conduit qu’elle atteint', () => {
    const from = shaftPlace(low!, 0, [0, 2])!;
    expect(pulledShaft(bare, from, 1)).toMatchObject({ opening: { side: 0, at: 5, face: 'top', length: 0.6, shaft: 1 }, level: 1.44, stands: true });
    expect(pulledShaft(bare, from, 0.05)).toBeUndefined();
    // Sous le conduit du haut : raccordée à 25 cm près, et si on tire plus loin.
    const under = shaftPlace(low!, 0, [0, 0])!;
    for (const by of [1.9, 4]) expect(pulledShaft(bare, under, by)!.opening.to).toBe('haut');
    expect(pulledShaft(bare, under, 1)!.opening.to).toBeUndefined();
    const over = shaftPlace(high!, 0, [0, 0])!;
    expect(pulledShaft(bare, over, -20)!.opening).toMatchObject({ face: 'bottom', to: 'bas' });
    // Vers le sol : jusqu'à un conduit posé au sol, pas plus bas ; un conduit au sol n'a pas la place.
    expect(pulledShaft(bare, shaftPlace(high!, 0, [3, 0])!, -20)).toMatchObject({ level: 0, stands: false });
    expect(pulledShaft(bare, under, -1)).toBeUndefined();
  });

  it.each([1, -20])('mène un conduit de son bout (tirée de %s m)', by => {
    const duct = by > 0 ? low! : high!;
    const from = shaftPlace(duct, 0, by > 0 ? [0, 2] : [3, 0])!;
    const shaft = pulledShaft(bare, from, by)!;
    const next: [number, number] = by > 0 ? [-3, 2] : [3, -3];
    const led = leadShaft(bare, duct.id, shaft.opening, [shaftStart(duct, from.at, next), next], [shaft.level, shaft.level], { incline: true, rampless: [true, true] }, { rampless: [true, true] });
    if ('reason' in led) throw new Error(led.reason);
    expect(checkFloorPlan(led.plan)).toEqual([]);
    expect(led.plan.ducts.find(item => item.id === duct.id)!.openings).toMatchObject([{ to: led.id }]);
    // Tirée de nouveau au même endroit : elle remplace la première.
    const again = layShaft(led.plan, duct.id, { ...shaft.opening, to: led.id });
    if ('reason' in again) throw new Error(again.reason);
    expect(again.plan.ducts.find(item => item.id === duct.id)!.openings).toHaveLength(1);
  });
});
