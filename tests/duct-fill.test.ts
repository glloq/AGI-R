// Lot CONDUITS-2 (note 36 de greg) : gabarits et intérieurs des conduits.
import { describe, expect, it } from 'vitest';
import { DUCT_GAUGES, ductGauge, ductLedEntities, ledPieces } from '../src/content/duct-fill';
import { restyleDuct } from '../src/content/floor-plan-ops';
import { applyFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, roomDocumentSchema } from '../src/content/room';

const sides = [{ axis: 'x' as const, from: [0, 0] as const, to: [3, 0] as const }, { axis: 'z' as const, from: [3, 0] as const, to: [3, 2] as const }];

describe('gabarits', () => {
  it('replié sous 45 cm, tank levé au-dessus', () => {
    expect(ductGauge(DUCT_GAUGES.compact.height)).toBe('compact');
    expect(ductGauge(DUCT_GAUGES.raised.height)).toBe('raised');
    expect(DUCT_GAUGES.raised.height).toBeGreaterThanOrEqual(0.45);
  });
});

describe('intérieur des conduits', () => {
  it('LED sous le toit, côtés en pente laissés nus, gardées en un seul objet', () => {
    const points = ledPieces(sides, [0, 0, 0], 0.34);
    expect(points.length).toBeGreaterThan(2);
    for (const led of points) expect(led.centre[1]).toBeGreaterThan(0.3);
    expect(ledPieces(sides, [0, 0.3, 0.3], 0.34).length).toBeLessThan(points.length);
    expect(ductLedEntities({ id: 'c' }, sides, [0, 0, 0], 0.34)).toEqual([]);
    const made = ductLedEntities({ id: 'c', leds: true }, sides, [0, 0, 0], 0.34);
    expect(made.map(item => item.id)).toEqual(['plan-duct-c-leds']);
    expect(made[0]!.surface?.emission).toBeGreaterThan(1);
  });

  it('le plan pose l’intérieur choisi, et le retire', () => {
    const base = singleRoomPlan(6, 5, 2.6);
    const room = base.rooms[0]!;
    const plan = floorPlanSchema.parse({ ...base, ducts: [{ id: 'c1', points: [[room.x + 1, room.z + 1], [room.x + 5, room.z + 1]] }] });
    const ids = (input: typeof plan) => floorPlanEntities(input).map(item => item.id).filter(id => /-(cables|pipes|leds)/.test(id));
    expect(ids(plan)).toEqual([]);
    const filled = floorPlanSchema.parse(restyleDuct(plan, 'c1', { fill: 'pipes', leds: true }));
    expect(ids(filled)).toEqual(['plan-duct-c1-leds']);
    // The room built from it stays valid (ids, colliders).
    const built = applyFloorPlan(floorPlanRoom(filled, "essai", "Essai"), filled);
    expect(() => roomDocumentSchema.parse(built)).not.toThrow();
    // Its pipes are tubes of the level, taken away with the rest.
    expect(built.routes?.map(route => route.id)).toEqual(['plan-duct-c1-pipes-1', 'plan-duct-c1-pipes-2']);
    const emptied = floorPlanSchema.parse(restyleDuct(filled, 'c1', { fill: 'none', leds: false }));
    expect(emptied.ducts[0]).not.toHaveProperty('fill');
    expect(emptied.ducts[0]).not.toHaveProperty('leds');
    expect(applyFloorPlan(built, emptied).routes).toEqual([]);
  });
});
