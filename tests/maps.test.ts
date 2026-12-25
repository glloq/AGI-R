import { describe, expect, it } from 'vitest';
import { darkRooms } from '../src/content/engine-settings';
import { checkFloorPlan } from '../src/content/floor-plan';
import { noirPlan, noirRoom, NOIR_CODE } from '../src/content/maps/noir';
import { floorPlanSchema } from '../src/content/room';
import { World } from '../src/runtime/world';
import { at, settle } from './complexe-kit';
import { use } from './hands-kit';

// The tests of Complexe are in tests/complexe*.test.ts (docs/90 CF-3), one file per part of the map.

describe('Noir (EX-2)', () => {
  it('n’a aucune lampe : toutes ses pièces sont en noir complet', () => {
    const plan = floorPlanSchema.parse(noirPlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    const room = noirRoom();
    expect(room.entities.filter(entity => entity.mechanism?.type === 'light')).toEqual([]);
    expect(darkRooms(room.floorPlan!, room.entities)).toEqual([true, true, true, true]);
  });

  it('se joue de bout en bout : câble guide, capteur sous la lampe, code au mur, sortie', () => {
    const world = new World(noirRoom());
    settle(world);
    at(world, -0.8, 2.3, Math.PI);
    expect(use(world, 'interrupteur-quai')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-pompes')).toBe(true);
    // Le capteur ne voit que la lampe du robot.
    at(world, 4.5, -5.6, 0);
    settle(world);
    expect(world.active('capteur')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world, 1);
    expect(world.active('capteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-local')).toBe(true);
    // Le code au mur apparaît sous la lampe.
    at(world, 1.5, -6.4, 0);
    settle(world);
    expect(world.active('code-mur')).toBe(true);
    at(world, 9, -5.9, 0);
    expect(world.submitAnswer('terminal', NOIR_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });
});
