import { describe, expect, it } from 'vitest';
import { contactSlots } from '../src/apps/sound-editor/contact-panel';
import { groundObjects } from '../src/apps/sound-editor/ground-noise';
import { pickOnPlan, planObjects } from '../src/apps/sound-editor/plan-objects';
import { coverAt, floorCovers } from '../src/content/floor-cover';
import { beltX, BELTS, DROP, LAID, laidX, lane, panelX, ROW_A, ROW_B, ROW_C, ROW_D, ROW_F, sonsR01Room, stripX } from '../src/content/maps/sons-r01';
import { entityFamily, floorFamily, SOUND_FAMILIES } from '../src/content/material-sounds';
import type { Entity } from '../src/content/room';
import { FLOOR_PRESETS } from '../src/content/surface-presets';
import { World } from '../src/runtime/world';
import { at, settle } from './complexe-kit';

const room = sonsR01Room();
const covers = floorCovers(room.entities);
/** What the game makes heard under R-01 (apps/session.ts). */
const heard = (world: World) => floorFamily(coverAt(covers, ...world.player) ?? world.groundEntity);
function standing(x: number, z: number, y = 0) {
  const world = new World(room);
  at(world, x, z, 0);
  world.player[1] = y;
  settle(world, 0.4);
  return world;
}
const named = (id: string) => room.entities.find(entity => entity.id === id)!;
const LAID_FAMILY = ['carpet', 'carpet', 'grate', 'grate', 'metal', 'rubber', 'metal', 'metal', 'metal', 'rubber', 'rubber'];
const BELT_FAMILIES = ['rubber', 'metal', 'grate', 'rubber'];

describe('« Sons de R-01 » (docs/237) : ce que R-01 fait entendre', () => {
  it('en roulant tout droit sur les treize sols, chacun dans sa matière', () => {
    const world = new World(room);
    world.heading = Math.PI / 2;
    const notes = new Map<number, Set<string>>();
    for (let tick = 0; tick < 3000 && world.player[0] < stripX(12); tick++) {
      world.step(1, 0, 1 / 30);
      const index = FLOOR_PRESETS.findIndex((_, k) => Math.abs(world.player[0] - stripX(k)) < 0.5);
      if (index >= 0) notes.set(index, (notes.get(index) ?? new Set()).add(heard(world)));
    }
    expect(FLOOR_PRESETS.map((_, index) => [...notes.get(index) ?? []])).toEqual(FLOOR_PRESETS.map(preset => [preset.roll]));
  });

  it('sur chaque chose posée au sol et sur chaque tapis roulant ; à côté, le béton', () => {
    expect(LAID.map((_, index) => heard(standing(laidX(index), ROW_B)))).toEqual(LAID_FAMILY);
    expect(BELTS.map((_, index) => heard(standing(beltX(index), ROW_C, 0.06)))).toEqual(BELT_FAMILIES);
    expect(heard(standing(3, 5.4))).toBe('concrete');
    // The tin of a duct's floor, not what its walls are lined with.
    expect(heard(standing(25.2, 9))).toBe('metal');
    expect(heard(standing(18.3, ROW_C, 0.5))).toBe('metal');
    expect(heard(standing(16.4, ROW_C, 0.3))).toBe('wood');
  });

  it('un tapis tourné n’est entendu que là où il est', () => {
    const rug = { ...named('pose-rug'), size: [2, 0.012, 0.4], angle: 45 } as Entity;
    const [x, , z] = rug.position;
    expect(coverAt([rug], x + 0.6, 0, z - 0.6)).toBe(rug);
    expect(coverAt([rug], x + 0.6, 0, z + 0.6)).toBeUndefined();
  });

  it('un panneau à heurter par matière, une caisse à pousser sur les sept, une vraie chute', () => {
    expect(SOUND_FAMILIES.map(family => entityFamily(named(`panneau-${family}`)))).toEqual(SOUND_FAMILIES);
    SOUND_FAMILIES.forEach((family, index) => {
      expect(heard(standing(lane.from + index * lane.step, ROW_F))).toBe(family);
      expect(pickOnPlan(room, panelX(index), ROW_D, 0)?.id).toBe(`panneau-${family}`);
    });
    const world = standing(4.6, 17.5, DROP);
    world.heading = Math.PI / 2;
    let landing = 0;
    for (let tick = 0; tick < 120; tick++) { world.step(1, 0, 1 / 30); landing = Math.max(landing, world.landingSpeed); }
    expect(landing).toBeGreaterThan(3.2);
  });
});

describe('plan de l’onglet Sons', () => {
  it('montre ce qui est posé au sol et le bruit que R-01 y fait', () => {
    const flat = planObjects(room, 0).filter(item => item.flat);
    const noise = groundObjects(room, 0);
    LAID.forEach((_, index) => {
      expect(flat.some(item => item.x === laidX(index) && item.z === ROW_B)).toBe(true);
      expect(noise.find(item => item.x === laidX(index) && item.z === ROW_B)).toMatchObject({ family: LAID_FAMILY[index], role: 'cover' });
    });
    BELTS.forEach((_, index) => expect(noise.find(item => item.x === beltX(index) && item.z === ROW_C)).toMatchObject({ family: BELT_FAMILIES[index], role: 'belt' }));
    FLOOR_PRESETS.forEach((_, index) => expect(flat.some(item => Math.abs(item.x - stripX(index)) < 0.1 && Math.abs(item.z - ROW_A) < 0.1)).toBe(true));
  });

  it('un clic choisit l’objet, sinon ce qui est au sol, sinon le sol de la pièce', () => {
    expect(pickOnPlan(room, laidX(0), ROW_B, 0)?.id).toBe('pose-rug');
    expect(pickOnPlan(room, 1.9, ROW_F, 0)?.id).toBe('caisse');
    expect(pickOnPlan(room, stripX(3), ROW_A, 0)?.id).toBe('plan-floorzone-roulement-4');
    expect(pickOnPlan(room, 3, 5.4, 0)?.structure).toBe('floor');
    expect(pickOnPlan(room, 12, 9, 0)?.structure).toBe('wall');
    expect(pickOnPlan(room, -5, -5, 0)).toBeUndefined();
  });

  it('l’inspecteur dit le choc, le roulement ou la poussée selon l’objet', () => {
    const uses = (id: string) => contactSlots(named(id)).map(({ use }) => use);
    expect(uses('pose-rug')).toEqual(['roll', 'push']);
    expect(uses('caisse')).toEqual(['impact']);
    expect(uses('ascenseur')).toEqual(['impact', 'roll', 'push']);
    expect(uses('nom-chute')).toEqual([]);
    expect(contactSlots(named('caisse'))[0]!.slot).toEqual({ at: 'object', id: 'caisse' });
    expect(contactSlots(pickOnPlan(room, 12, 9, 0)!)[0]!.slot).toMatchObject({ at: 'family', use: 'impact' });
  });
});

it('la carte : l’interrupteur met les tapis en marche ; les objets mous et la céramique ont leur choc', () => {
  const world = standing(beltX(0), ROW_C, 0.06);
  const start = world.player[0];
  settle(world, 1);
  expect(world.player[0]).toBeCloseTo(start, 3);
  at(world, 0.36, ROW_C, Math.PI / 2);
  world.player[1] = 0;
  settle(world, 0.2);
  expect(world.interact('marche-tapis')).toBe(true);
  at(world, beltX(0), ROW_C, 0);
  world.player[1] = 0.06;
  settle(world, 1.5);
  expect(Math.abs(world.player[0] - start)).toBeGreaterThan(0.1);
  expect(['sofa', 'toilet', 'traffic-cone'].map(id => entityFamily(named(`choc-${id}`)))).toEqual(['carpet', 'tile', 'rubber']);
});
