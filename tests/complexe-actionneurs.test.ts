import { describe, expect, it } from 'vitest';
import { kitAssetFor } from '../src/content/asset-kit';
import { complexeRoom } from '../src/content/maps/complexe';
import { ACTUATOR_WALL } from '../src/content/maps/complexe/parties/99-actionneurs';
import { checkFloorPlan } from '../src/content/floor-plan';
import { overlapping } from '../src/runtime/placement';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

// Complexe, the crash test map: the actuators drawn again on the hall's west wall (lots ACT-1, ACT-2).
describe('Complexe : le mur des actionneurs de l’accueil (lots ACT-1, ACT-2)', () => {
  it('levier, manivelle, sélecteur et lecteur de carte au mur ouest, dans leur nouveau dessin, sans chevauchement', () => {
    const room = complexeRoom();
    const of = (id: string) => room.entities.find(entity => entity.id === id)!;
    expect(kitAssetFor(of(ACTUATOR_WALL.lever))).toBe('wall-lever');
    expect(kitAssetFor(of(ACTUATOR_WALL.crank))).toBe('wall-crank');
    expect(kitAssetFor(of(ACTUATOR_WALL.selector))).toBe('selector-knob');
    expect(kitAssetFor(of(ACTUATOR_WALL.reader))).toBe('card-reader');
    expect(kitAssetFor(of(ACTUATOR_WALL.card))).toBe('access-card');
    expect(kitAssetFor(of(ACTUATOR_WALL.pedal))).toBe('foot-pedal');
    // The switch of ZIA's storey and the red room's plate wear the new look too.
    expect(kitAssetFor(of('zia-interrupteur-piege'))).toBe('switch-box');
    expect(kitAssetFor(of('plaque-rouge'))).toBe('scale-plate');
    for (const id of Object.values(ACTUATOR_WALL)) expect(overlapping(room, of(id)), id).toBeUndefined();
    expect(room.entities.length).toBeLessThanOrEqual(242);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('joué : le levier et la manivelle tournent, la carte prise et glissée dans la fente allume le lecteur', () => {
    const world = new World(direct());
    settle(world);
    world.player[1] = 0;
    at(world, 0.55, 2.45, Math.PI / 2);
    const lever = world.angle(ACTUATOR_WALL.lever);
    expect(world.interact(ACTUATOR_WALL.lever)).toBe(true);
    settle(world, 1);
    expect(world.angle(ACTUATOR_WALL.lever)).not.toBeCloseTo(lever, 3);
    at(world, 0.55, 2.8, Math.PI / 2);
    expect(world.interact(ACTUATOR_WALL.crank)).toBe(true);
    at(world, 0.95, 3.4, Math.PI / 2);
    expect(world.active(ACTUATOR_WALL.reader)).toBe(false);
    expect(world.interact(ACTUATOR_WALL.card)).toBe(true);
    at(world, 0.55, 3.4, Math.PI / 2);
    expect(world.interact(ACTUATOR_WALL.reader)).toBe(true);
    settle(world, 0.5);
    expect(world.active(ACTUATOR_WALL.reader)).toBe(true);
    // The pedal (ACT-4) is pressed while R-01 stands on it.
    expect(world.active(ACTUATOR_WALL.pedal)).toBe(false);
    at(world, 1.1, 2.6);
    settle(world, 0.5);
    expect(world.active(ACTUATOR_WALL.pedal)).toBe(true);
  });
});
