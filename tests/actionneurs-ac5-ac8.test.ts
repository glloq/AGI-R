import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanLinks, floorPlanRoom, restyleDoor, singleRoomPlan } from '../src/content/floor-plan';
import { DOOR_LOOK_SPECS, doorLooksFor } from '../src/content/floor-plan-data';
import { functionalDefault } from '../src/content/catalog-sections';
import { kitAssets } from '../src/content/kit-catalog';
import { createPiece } from '../src/content/pieces';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { World } from '../src/runtime/world';

/** Two rooms (west x −3..3, east 3..7), a low passage between them. */
const twoRooms = (door: Partial<FloorPlan['doors'][number]>, ducts: FloorPlan['ducts'] = []): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }],
    doors: [{ id: 'bas', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.55, ...door }], ducts,
  });
};

/** R-01 folded up, west of the passage, driving east for `steps` frames: where it ends. */
function drive(plan: FloorPlan, steps = 200) {
  const base = floorPlanRoom(plan, 'ac5', 'AC-5');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  world.player[0] = 2;
  world.player[2] = 1.5;
  (world as unknown as { heading: number }).heading = -Math.PI / 2;
  for (let i = 0; i < steps; i++) world.step(1, 0, 1 / 30);
  return world.player[0];
}

describe('AC-5 : passages bas et bouts de conduit fermés par une trappe robot ou une grille', () => {
  it('avec une pièce derrière, le passage bas propose ouvert, trappe robot et grille ; la trappe basculante reste pour un mur extérieur', () => {
    expect(doorLooksFor('crawl', false)).toEqual(['flap', 'vent']);
    expect(DOOR_LOOK_SPECS.flap.motions).toEqual(['up', 'down', 'slide']);
    expect(DOOR_LOOK_SPECS.hatch.nowhere).toBe(true);
  });

  it('une trappe robot entre deux pièces est un vantail qui s’ouvre, dans sa couleur, avec sa zone d’approche', () => {
    const plan = twoRooms({ look: 'flap', tint: '#3fa05a' });
    expect(checkFloorPlan(plan)).toEqual([]);
    const leaf = floorPlanEntities(plan).find(item => item.id === 'plan-door-bas')!;
    expect(leaf).toMatchObject({ model: 'robot-flap', color: '#3fa05a', structure: 'door', mechanism: { type: 'door' } });
    expect(leaf.label).toMatch(/^Trappe robot · /);
    expect(floorPlanLinks(plan)).toContainEqual({ from: 'plan-zone-bas', to: 'plan-door-bas' });
    // Sliding sideways, the other way with `flip`; sinking into the floor.
    const slide = floorPlanEntities(twoRooms({ look: 'vent', motion: 'slide' })).find(item => item.id === 'plan-door-bas')!;
    expect(slide.mechanism).toMatchObject({ type: 'door', travel: [0, 0, expect.any(Number)] });
    const down = floorPlanEntities(twoRooms({ look: 'vent', motion: 'down' })).find(item => item.id === 'plan-door-bas')!;
    expect((down.mechanism as { travel: number[] }).travel[1]).toBeLessThan(0);
  });

  it('sans aspect le passage reste ouvert ; choisir « ouvert » retire le mouvement et garde la pièce traversable', () => {
    expect(floorPlanEntities(twoRooms({})).some(item => item.id === 'plan-door-bas')).toBe(false);
    const back = restyleDoor(twoRooms({ look: 'flap', motion: 'slide', tint: '#d84a3a' }), 'bas', { kind: 'crawl', look: undefined, tint: '' });
    expect(back.doors[0]).not.toHaveProperty('motion');
    expect(back.doors[0]).not.toHaveProperty('tint');
  });

  it('partie jouée : R-01 replié passe la trappe automatique, une trappe sur signal l’arrête', () => {
    expect(drive(twoRooms({}))).toBeGreaterThan(3.5);
    expect(drive(twoRooms({ look: 'flap' }))).toBeGreaterThan(3.5);
    expect(drive(twoRooms({ look: 'flap', auto: false }))).toBeLessThan(3);
  });

  it('bout de conduit : grille ou trappe robot tournée vers la pièce, ouverture en 4 sens, couleur', () => {
    const duct = (style: NonNullable<FloorPlan['ducts'][number]['hatchStyle']>[0]) => {
      const plan = floorPlanSchema.parse({ ...twoRooms({ height: 0.34 }, [{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false], hatchStyle: [style, {}] }]) });
      expect(checkFloorPlan(plan)).toEqual([]);
      return floorPlanEntities(plan).find(item => item.id === 'plan-duct-c1-hatch-1')!;
    };
    expect(duct({}).model).toBeUndefined();
    const flap = duct({ look: 'flap', tint: '#e2b13c' });
    // The end at x = 1 looks west (way −1 along x): the flap's front turned to −x.
    expect(flap).toMatchObject({ model: 'robot-flap', yaw: 3, color: '#e2b13c' });
    expect(duct({ look: 'grate', slide: 'down' }).mechanism).toMatchObject({ travel: [0, expect.any(Number), 0] });
    expect((duct({ slide: 'down' }).mechanism as { travel: number[] }).travel[1]).toBeLessThan(0);
    const left = (duct({ slide: 'left' }).mechanism as { travel: number[] }).travel;
    const right = (duct({ slide: 'right' }).mechanism as { travel: number[] }).travel;
    expect(left[2]).toBeCloseTo(-right[2]!, 6);
    expect(left[2]).not.toBe(0);
  });
});

describe('AC-8 : boutons en formes et interrupteurs', () => {
  const models = ['button-square', 'button-triangle', 'button-round', 'toggle-switch', 'flat-switch'] as const;

  it('chaque modèle est léger, se pose au mur et marche dès qu’il est posé', async () => {
    await loadKitAssets(models);
    for (const model of models) {
      const size = [...kitAssets[model].size] as [number, number, number];
      const { triangles, body, light } = buildKitAsset(model, { size, color: '#3a8fd8' });
      // Inside its reference box (the kit pack refuses an asset that pokes out).
      for (const [index, value] of [...body.positions, ...light.positions].entries()) expect(Math.abs(value), `${model} axe ${index % 3}`).toBeLessThanOrEqual(size[index % 3]! / 2 + 1e-6);
      expect(triangles, model).toBeGreaterThan(10);
      expect(triangles, model).toBeLessThan(200);
      const piece = createPiece({ entities: [] } as never, `kit:${model}`, 0, 0);
      expect(piece.mechanism?.type, model).toBe(model.endsWith('switch') ? 'switch' : 'timed-button');
      expect(functionalDefault(model), model).toBeDefined();
    }
  });
});

describe('AC-8 : le levier de l’interrupteur à bascule bascule', () => {
  it('le levier est la partie témoin, dessinée vers le haut : allumée, la vue la retourne vers le bas', async () => {
    await loadKitAssets(['toggle-switch']);
    const { light } = buildKitAsset('toggle-switch', { size: [0.08, 0.12, 0.07], color: '#c0392b' });
    const ys = light.positions.filter((_, index) => index % 3 === 1);
    expect(light.triangles).toBeGreaterThan(10);
    expect(Math.max(...ys)).toBeGreaterThan(0.02);
    expect(Math.min(...ys)).toBeGreaterThan(-0.01);
    const { KitLibrary } = await import('../src/rendering/kit/scene');
    const kit = new KitLibrary();
    const made = kit.instantiate({ id: 'bascule', label: 'Bascule', position: [0, 1, 0], size: [0.08, 0.12, 0.07], color: '#c0392b', model: 'toggle-switch', mechanism: { type: 'switch', initial: false } } as never);
    const bat = made.object.children.find(child => child.userData.agirIndicator)!;
    made.indicator!(true);
    expect(bat.scale.y).toBe(-1);
    made.indicator!(false);
    expect(bat.scale.y).toBe(1);
    kit.dispose();
  });
});
