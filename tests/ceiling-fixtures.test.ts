import { describe, expect, it } from 'vitest';
import { floorPlanEntities, floorPlanRoom, GLOW_EMISSION, ownRoomLamps, planLamps, roomLights, singleRoomPlan } from '../src/content/floor-plan';
import { fixtureLooks, LAMP_LOOK_SPECS } from '../src/content/floor-plan-data';
import { darkRooms } from '../src/content/engine-settings';
import { GLOW_LIFT, roomTint } from '../src/content/room-rects';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { darkTints } from '../src/rendering/room-mask';

type Fixtures = NonNullable<FloorPlan['rooms'][number]['fixtures']>;
/** One room of 8 × 6 m (x −4..4, z −3..3) with these ceiling lamps. */
const lit = (fixtures?: Fixtures, extra: Record<string, unknown> = {}) => {
  const plan = singleRoomPlan(8, 6);
  return floorPlanSchema.parse({ ...plan, rooms: [{ ...plan.rooms[0]!, lights: false, ...(fixtures ? { fixtures } : {}), ...extra }] });
};
const own = (plan: FloorPlan) => planLamps(plan).filter(lamp => !lamp.own);

describe('lampes du plafond en presets (MS-3, docs/78)', () => {
  it('quatre familles : aucune, plafonniers, suspensions, plafond lumineux ; les looks de chaque famille', () => {
    expect(fixtureLooks('ceiling')).toEqual(['ceiling', 'strip', 'panel', 'tubes', 'cage', 'tube', 'downlight']);
    expect(fixtureLooks('pendant')).toEqual(['bulb', 'cone', 'globe', 'dish', 'batten']);
    expect(own(lit({ kind: 'none' }))).toEqual([]);
    expect(own(lit({ kind: 'glow' }))).toEqual([]);
    expect(own(lit({ kind: 'ceiling' })).length).toBe(6);
    // A pendant room without its own look: the room's style lamp if it hangs, else the industrial one.
    expect(new Set(own(lit({ kind: 'pendant' })).map(lamp => lamp.look))).toEqual(new Set(['cone']));
    expect(new Set(own(lit({ kind: 'pendant', look: 'dish' })).map(lamp => lamp.look))).toEqual(new Set(['dish']));
  });

  it('sans preset, les anciennes grilles ne bougent pas (lights: true)', () => {
    const plan = singleRoomPlan(8, 6);
    const before = planLamps({ ...plan, rooms: [{ ...plan.rooms[0]!, lights: true }] });
    expect(before.map(lamp => [lamp.x, lamp.z, lamp.turn])).toEqual([[-2.667, -1.5, false], [0, -1.5, false], [2.667, -1.5, false], [-2.667, 1.5, false], [0, 1.5, false], [2.667, 1.5, false]].slice(0, before.length));
  });

  it('densité, ligne, le long des murs, marge, en travers', () => {
    expect(own(lit({ kind: 'ceiling', density: 24 })).length).toBe(2);
    expect(own(lit({ kind: 'ceiling', density: 4 })).length).toBe(6);
    const line = own(lit({ kind: 'ceiling', layout: 'line', density: 12 }));
    expect(line.map(lamp => lamp.z)).toEqual([0, 0, 0, 0]);
    const edges = own(lit({ kind: 'ceiling', layout: 'edges', margin: 0.5 }));
    expect(new Set(edges.map(lamp => lamp.z))).toEqual(new Set([-2.5, 2.5]));
    const margin = own(lit({ kind: 'ceiling', layout: 'line', density: 12, margin: 1 }));
    expect(margin.map(lamp => lamp.x)).toEqual([-3, -1, 1, 3]);
    // Long lamps along the room (8 m along X), or across it.
    expect(own(lit({ kind: 'ceiling', look: 'tube' })).every(lamp => !lamp.turn)).toBe(true);
    expect(own(lit({ kind: 'ceiling', look: 'tube', across: true })).every(lamp => lamp.turn)).toBe(true);
  });

  it('une suspension pend de la longueur réglée, le haut au plafond', () => {
    const plan = lit({ kind: 'pendant', look: 'dish', drop: 1 });
    const lamps = roomLights(plan);
    expect(lamps.every(lamp => lamp.model === 'pendant-dish' && lamp.size[1] === 1 && Math.abs(lamp.position[1] + 0.5 - 2.6) < 1e-6)).toBe(true);
    const bulbs = roomLights(lit({ kind: 'pendant', look: 'bulb', drop: 0.8 }));
    expect(bulbs.every(lamp => Math.abs(lamp.position[1] - (2.6 - 0.8)) < 1e-6)).toBe(true);
  });

  it('plafond lumineux : dalles émissives dessous, pièce éclairée sans lampe, ambiance montée d’un cran', () => {
    const plan = lit({ kind: 'glow' }, { light: 'cold' });
    const ceiling = floorPlanEntities(plan).find(entity => entity.structure === 'ceiling')!;
    expect(ceiling.surface?.faces?.bottom).toEqual({ material: 'ceiling-tiles', tint: '#ffffff', emission: GLOW_EMISSION });
    expect(roomTint(plan.rooms[0]!)![2]).toBeCloseTo(1.12 * GLOW_LIFT);
    expect(darkTints(plan, [false])).toHaveLength(3);
    // Two rooms, one with lamps, one glowing: neither is dark.
    const two = floorPlanSchema.parse({ ...plan, rooms: [plan.rooms[0]!, { ...plan.rooms[0]!, id: 'b', label: 'B', x: 4, fixtures: { kind: 'ceiling' } }] });
    expect(darkRooms(two, roomLights(two))).toEqual([false, false]);
    // Pitch dark wins: no glow.
    expect(roomTint({ light: 'dark', fixtures: { kind: 'glow' } })).toEqual([0, 0, 0]);
  });

  it('modifier une lampe de la grille la rend posée, avec son look, et retire le preset', () => {
    const plan = lit({ kind: 'pendant', look: 'dish' });
    const { plan: next } = ownRoomLamps(plan, plan.rooms[0]!.id);
    expect(next.rooms[0]!.fixtures).toBeUndefined();
    expect(next.lamps.every(lamp => lamp.look === 'dish')).toBe(true);
    expect(planLamps(next).length).toBe(planLamps(plan).length);
  });

  it('champ optionnel (pas de nouvelle version) : une salle de la version précédente passe sans changement ; un preset inconnu est refusé', () => {
    const room = floorPlanRoom(lit({ kind: 'ceiling', look: 'downlight', density: 6 }), 'f', 'F');
    expect(roomSchema.parse({ ...room, schemaVersion: ROOM_SCHEMA_VERSION - 1 })).toEqual(roomSchema.parse(room));
    expect(floorPlanSchema.safeParse({ ...room.floorPlan, rooms: [{ ...room.floorPlan!.rooms[0]!, fixtures: { kind: 'laser' } }] }).success).toBe(false);
    expect(LAMP_LOOK_SPECS.batten.long && LAMP_LOOK_SPECS.batten.pendant).toBe(true);
  });
});
