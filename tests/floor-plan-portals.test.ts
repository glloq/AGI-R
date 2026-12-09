import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { portalArrow, portalPlacement } from '../src/content/floor-plan-ducts';
import { portalPlan, portalPlanLabRoom } from './fixtures/scenes/portal-plan-lab';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** One room 12 × 8 m (x −6..6, z −4..4) with two ducts whose middle sides look alike. */
const plan = (b: [number, number][], both = false): FloorPlan => floorPlanSchema.parse({
  ...singleRoomPlan(12, 8),
  ducts: [
    // +z, then +x for 2 m (between a right and a left corner), then +z.
    { id: 'a', points: [[-5, -3], [-5, 0], [-3, 0], [-3, 3]] },
    { id: 'b', points: b },
  ],
  portals: [{ id: 't1', from: 'a', to: 'b', both }],
});
/** The same shape a quarter turn later: +x, then −z for 2 m, then +x. */
const turned: [number, number][] = [[1, 2], [3, 2], [3, 0], [5, 0]];

const room = (input: FloorPlan) => {
  const base = floorPlanRoom(input, 'portails', 'Portails');
  return roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } });
};

describe('téléportation cachée entre deux conduits (PL-11)', () => {
  it('le plan choisit le milieu des côtés semblables, entre deux coudes, et le quart de tour', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(64);
    const input = plan(turned);
    expect(checkFloorPlan(input)).toEqual([]);
    const place = portalPlacement(input.ducts, input.portals[0]!);
    expect(place).toMatchObject({ from: { side: 1, centre: [-4, 0], axis: 'x', direction: 1, length: 2 }, to: { side: 1, centre: [3, 1], axis: 'z', direction: -1, length: 2 }, turn: 1 });
    const gate = floorPlanEntities(input).find(item => item.id === 'plan-portal-t1')!;
    expect(gate.mechanism).toEqual({ type: 'teleport', axis: 'x', direction: 1, target: [3, 0, 1], turn: 1 });
    expect(gate.solid).toBe(false);
    expect(floorPlanEntities(input).some(item => item.id === 'plan-portal-t1-back')).toBe(false);
  });

  it('refuse deux conduits sans côtés semblables, ou un conduit absent', () => {
    // Middle side 3 m long: not like a's 2 m.
    expect(checkFloorPlan(plan([[1, 2], [3, 2], [3, -1], [5, -1]])).join(' ')).toMatch(/aucun endroit/);
    // Same length, but turning the other way at its end.
    expect(checkFloorPlan(plan([[1, -2], [3, -2], [3, 0], [1, 0]])).join(' ')).toMatch(/aucun endroit/);
    // Two rooms with different floors: allowed since PL-10c (a duct has its own metal floor);
    // two ducts of different looks are not.
    const split = plan(turned);
    const right = { ...split.rooms[0]!, id: 'droite', label: 'Droite', x: 0, width: 6, floor: { material: 'checker' as const } };
    const floors = floorPlanSchema.parse({ ...split, rooms: [{ ...split.rooms[0]!, width: 6 }, right] });
    expect(checkFloorPlan(floors).join(' ')).not.toMatch(/différent/);
    const looks = floorPlanSchema.parse({ ...floors, ducts: floors.ducts.map((duct, index) => index ? { ...duct, look: 'rust' as const } : duct) });
    expect(checkFloorPlan(looks).join(' ')).toMatch(/d’aspect différent/);
    const lit = floorPlanSchema.parse({ ...floors, ducts: floors.ducts.map((duct, index) => index ? { ...duct, light: true } : duct) });
    expect(checkFloorPlan(lit).join(' ')).toMatch(/d’aspect différent/);
    // A 45 cm duct and a 34 cm one: the jump would show.
    const mixed = plan(turned);
    expect(checkFloorPlan({ ...mixed, ducts: [mixed.ducts[0]!, { ...mixed.ducts[1]!, height: 0.45 }] }).join(' ')).toMatch(/hauteurs différentes/);
    const lost = floorPlanSchema.parse({ ...plan(turned), ducts: [plan(turned).ducts[0]] });
    expect(checkFloorPlan(lost).join(' ')).toMatch(/n’existe plus/);
  });

  it('R-01 qui traverse le milieu continue dans l’autre conduit, tourné avec lui ; pas en sens inverse', () => {
    const world = new World(room(plan(turned)));
    world.player[0] = -4.3;
    world.player[2] = 0;
    world.heading = -Math.PI / 2;
    for (let i = 0; i < 30 && world.player[0] < 0; i++) world.step(1, 0, 1 / 30);
    // Landed in b, past its middle (z < 1), heading turned by a quarter turn.
    expect(world.player[0]).toBeCloseTo(3, 1);
    expect(world.player[2]).toBeLessThan(1);
    expect(world.player[2]).toBeGreaterThan(0.6);
    expect(Math.cos(world.heading)).toBeCloseTo(1, 1);
    // Going back through b's middle: nothing, the way back is not on.
    for (let i = 0; i < 30; i++) world.step(0, 1, 1 / 30);
    expect(world.player[0]).toBeCloseTo(3, 1);
  });

  it('dans les deux sens : le retour par le milieu de b ramène au milieu de a', () => {
    const input = plan(turned, true);
    expect(floorPlanEntities(input).find(item => item.id === 'plan-portal-t1-back')!.mechanism).toEqual({ type: 'teleport', axis: 'z', direction: 1, target: [-4, 0, 0], turn: 3 });
    const world = new World(room(input));
    world.player[0] = 3;
    world.player[2] = 0.7;
    for (let i = 0; i < 30 && world.player[0] > 0; i++) world.step(0, 1, 1 / 30);
    expect(world.player[0]).toBeLessThan(-4);
    expect(world.player[2]).toBeCloseTo(0, 1);
  });

  it('rejoué, le saut est le même', () => {
    const run = () => {
      const world = new World(room(plan(turned)));
      world.player[0] = -4.3;
      world.player[2] = 0;
      for (let i = 0; i < 20; i++) world.step(1, 0, 1 / 30);
      return world.snapshot();
    };
    expect(run()).toEqual(run());
  });

  it('la flèche du plan relie les deux endroits cachés, ou les milieux des conduits quand rien ne va', () => {
    const input = plan(turned);
    expect(portalArrow(input.ducts, input.portals[0]!)).toEqual({ from: [-4, 0], to: [3, 1], ok: true });
    const bad = plan([[1, 2], [3, 2], [3, -1], [5, -1]]);
    expect(portalArrow(bad.ducts, bad.portals[0]!)).toMatchObject({ ok: false });
  });

  it('scène « conduits jumeaux » : plan valide, R-01 replié passe du hall au coffre fermé, et revient', () => {
    const scene = floorPlanSchema.parse(portalPlan());
    expect(checkFloorPlan(scene)).toEqual([]);
    const world = new World(roomSchema.parse({ ...portalPlanLabRoom(), settings: { ...portalPlanLabRoom().settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    // In the hall's duct, on its side across (z = 3), going +x.
    world.player[0] = -2.7;
    world.player[2] = 3;
    world.heading = -Math.PI / 2;
    for (let i = 0; i < 30 && world.player[2] > 0; i++) world.step(1, 0, 1 / 30);
    expect(world.player[2]).toBeCloseTo(-3, 1);
    expect(world.player[0]).toBeGreaterThan(-2.1);
    // The other way through the same place: in the hall again.
    for (let i = 0; i < 60 && world.player[2] < 0; i++) world.step(-1, 0, 1 / 30);
    expect(world.player[2]).toBeCloseTo(3, 1);
  });
});
