// Docs/223 (greg 2026-12-28 : « des angles levés pour les virages rapides … limité pour les conduits
// hauts principalement ») : le tapis d'un conduit tourne en courbe, relevée si le conduit est assez haut.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ductLean } from '../src/content/duct-belt';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const plan = (duct: object) => floorPlanSchema.parse({
  ...singleRoomPlan(10, 8),
  ducts: [{ id: 'tapis', points: [[-4, -2], [1, -2], [1, 3]], capped: [false, true], belt: 1.4, beltCurve: {}, ...duct }],
});
const curves = (made: ReturnType<typeof plan>) => floorPlanEntities(made).filter(item => item.shape === 'curve');
const world = (made: ReturnType<typeof plan>) => {
  const base = floorPlanRoom(made, 'tapis', 'Tapis');
  return new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
};

describe('conduit à tapis courbe (docs/223)', () => {
  it('une courbe remplit le coin, les tapis droits s’arrêtent à son bord, sans petites rampes', () => {
    const made = plan({});
    expect(checkFloorPlan(made)).toEqual([]);
    const [curve, ...others] = curves(made);
    expect(others).toEqual([]);
    expect(curve).toMatchObject({ solid: false, soundGain: 0, size: [0.6, 0.016, 0.6], mechanism: { speed: -1.4, curve: { centre: [-1, 1], inner: 0 } } });
    expect(curve!.position[0]).toBeCloseTo(1);
    expect(curve!.position[2]).toBeCloseTo(-2);
    const entities = floorPlanEntities(made);
    expect(entities.some(item => item.id.includes('-bank-'))).toBe(false);
    for (const belt of entities.filter(item => item.id.includes('-belt-'))) {
      const over = Math.min(belt.position[0] + belt.size[0] / 2, 1.3) - Math.max(belt.position[0] - belt.size[0] / 2, 0.7) > 1e-3
        && Math.min(belt.position[2] + belt.size[2] / 2, -1.7) - Math.max(belt.position[2] - belt.size[2] / 2, -2.3) > 1e-3;
      expect(over, belt.id).toBe(false);
    }
  });

  it('ne se relève que dans un conduit assez haut, sans toucher le toit', () => {
    expect(ductLean(0.6, 0.34, 18)).toBe(0);
    expect(ductLean(0.6, 0.6, undefined)).toBe(0);
    expect(ductLean(0.6, 0.6, 18)).toBeGreaterThan(0.15);
    for (const width of [0.5, 0.6, 0.8, 1, 1.2]) expect(ductLean(width, 0.6, 26)).toBeLessThanOrEqual(0.25);
    expect(curves(plan({ beltCurve: { bank: 18 } }))[0]!.mechanism).not.toHaveProperty('curve.bank');
    expect(curves(plan({ height: 0.8, beltCurve: { bank: 18 } }))[0]!.mechanism).toHaveProperty('curve.bank');
  });

  it('un coin avant ou après une montée tourne en courbe aussi ; pas à côté d’un côté sans tapis', () => {
    expect(curves(plan({ beltSides: [0] }))).toEqual([]);
    for (const levels of [[0, 0, 0.8], [0, 0.5, 1], [0.8, 0.8, 0], [0.5, 0, 0.5]]) {
      const climbing = plan({ levels, incline: true, capped: [true, true] });
      expect(checkFloorPlan(climbing)).toEqual([]);
      expect(curves(climbing), levels.join()).toHaveLength(1);
      expect(() => roomSchema.parse(floorPlanRoom(climbing, 'tapis', 'Tapis'))).not.toThrow();
    }
  });

  for (const [name, duct] of [
    ['à plat, 34 cm', {}], ['à plat, rapide', { belt: 2.2 }], ['relevé, 60 cm', { height: 0.6, belt: 2.2, beltCurve: { bank: 18 } }], ['très relevé, large et haut', { height: 1, width: 1.2, belt: 3, beltCurve: { bank: 26 } }],
    ['après une montée', { levels: [0, 0.5, 0.5], incline: true }], ['avant une montée', { levels: [0, 0, 0.8], incline: true }], ['entre deux montées, relevé', { levels: [0, 0.5, 1], incline: true, height: 0.6, beltCurve: { bank: 26 } }], ['relevé, en hauteur', { levels: [0.6, 0.6, 0.6], height: 0.6, beltCurve: { bank: 26 } }],
  ] as const) for (const way of [1, -1]) it(`porte R-01 dans le virage : ${name}, ${way > 0 ? 'aller' : 'retour'}`, () => {
    const levels = 'levels' in duct ? duct.levels : [0, 0, 0];
    const made = plan({ ...duct, belt: way * ('belt' in duct ? duct.belt : 1.4), capped: [true, true] });
    const game = world(made);
    const start = way > 0 ? [-3.5, levels[0]! + 0.02, -2] : [1, levels[2]! + 0.02, 2.4];
    [game.player[0], game.player[1], game.player[2]] = start as [number, number, number];
    game.heading = way > 0 ? -Math.PI / 2 : 0;
    const there = () => (way > 0 ? game.player[2] > 2 : game.player[0] < -3);
    for (let i = 0; i < 60 * 14 && !there(); i++) game.step(0, 0, 1 / 60);
    expect(there(), game.player.join()).toBe(true);
    // Turned with the belt.
    if (way > 0) expect(Math.cos(game.heading)).toBeLessThan(-0.95); else expect(Math.sin(game.heading)).toBeGreaterThan(0.95);
  });
});
