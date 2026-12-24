import { beforeAll, describe, expect, it } from 'vitest';
import { bakeEntity } from '../src/apps/collision-geometry';
import { bureauxRoom, BUREAUX_CODE, MEETING_TABLE_PRECISE } from './fixtures/scenes/demos/bureaux';
import { hangarRoom, MEZZANINE } from './fixtures/scenes/demos/hangar';
import { optiqueRoom, OPTIQUE_PHOTO } from './fixtures/scenes/demos/optique';
import { reveilRoom, REVEIL_CODE } from './fixtures/scenes/demos/reveil';
import { World } from '../src/runtime/world';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { use } from './hands-kit';

// The Studio loads every decor lot when it starts (ADR 0106): its bakes see the real models.
beforeAll(loadStudioDecor);

/** Puts R-01 at (x, z) facing `heading` (0: north, toward -z). */
function at(world: World, x: number, z: number, heading = 0) {
  world.player[0] = x;
  world.player[2] = z;
  world.heading = heading;
}
/** Drives toward (x, z) in world directions for `seconds`. */
const drive = (world: World, x: number, z: number, seconds: number) => { for (let t = 0; t < seconds * 30; t++) world.step(x, z, 1 / 30); };
const settle = (world: World, seconds = 0.5) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };

describe('Démo 1 · Réveil', () => {
  it('se joue de bout en bout : interrupteur, caisse sur la plaque, code sous la lampe, sortie', () => {
    const world = new World(reveilRoom());
    settle(world);
    expect(world.active('plan-door-porte-reserve')).toBe(false);
    at(world, -1.2, -1.75);
    expect(use(world, 'interrupteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-reserve')).toBe(true);
    // Presses of E (5 cm each, ADR 0086) north put the crate on the plate.
    for (let push = 0; push < 40 && !world.active('plaque'); push++) {
      const crate = world.position(world.room.entities.find(entity => entity.id === 'caisse')!);
      at(world, crate[0], crate[2] + 0.55);
      expect(use(world, 'caisse'), `poussée ${push + 1}`).toBe(true);
    }
    settle(world, 1);
    expect(world.active('plaque')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-sortie')).toBe(true);
    // The code on the storeroom floor only shows under the robot's lamp.
    at(world, 1.7, -0.5);
    settle(world);
    expect(world.active('code-sol')).toBe(false);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world);
    expect(world.active('code-sol')).toBe(true);
    at(world, 6.5, -0.5);
    expect(world.submitAnswer('terminal', REVEIL_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });

  it('la porte sur le mur extérieur est condamnée et la lampe est la seule capacité', () => {
    const room = reveilRoom();
    const shut = room.entities.find(entity => entity.id === 'plan-door-porte-condamnee')!;
    expect(shut.mechanism).toBeUndefined();
    expect(shut.label).toContain('condamnée');
    const world = new World(room);
    expect(world.can('lamp')).toBe(true);
    expect(world.can('jump')).toBe(false);
  });
});

describe('Démo 2 · Bureaux', () => {
  it('se joue de bout en bout : planche et interrupteur, clé sous le bureau, serrure, code du post-it, sortie', () => {
    const world = new World(bureauxRoom());
    settle(world);
    // From the floor of office 1 the switch at human height is out of reach; up the plank onto the desk, it is not.
    at(world, -6.5, -3.9);
    expect(world.interactables().map(entity => entity.id)).not.toContain('interrupteur');
    at(world, -6.5, -1.4);
    drive(world, 0, -1, 4);
    expect(world.player[1]).toBeCloseTo(0.75, 2);
    expect(use(world, 'interrupteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-reunion')).toBe(true);
    world.player[1] = 0;
    // Under the desk of office 2: R-01 fits under it and picks up the key.
    at(world, -2.2, -3.9);
    expect(world.canSpawn([-2.2, 0, -4.0]), 'sous le bureau').toBe(true);
    expect(use(world, 'cle')).toBe(true);
    expect(world.carriedItem).toBe('cle');
    at(world, 7, 0.2, 0);
    expect(use(world, 'serrure')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-reserve')).toBe(true);
    // The sticky note is under the meeting table: readable from under it.
    at(world, -5.65, 3.2, Math.PI / 2);
    expect(world.interactables().map(entity => entity.id)).toContain('post-it');
    at(world, 5, 3.8);
    expect(world.submitAnswer('terminal', BUREAUX_CODE)).toBe('accepted');
    settle(world);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });

  it('la table de réunion garde la collision que l’éditeur cuit en « Mesh précis »', () => {
    const table = bureauxRoom().entities.find(entity => entity.id === 'table-reunion')!;
    expect(bakeEntity(table, 'precise')).toEqual(MEETING_TABLE_PRECISE);
  });

  it('la batterie couvre le parcours sans détour', () => {
    const room = bureauxRoom();
    expect(room.battery?.capacity).toBeGreaterThan(0);
    // Straight legs of the route: start → office 2 → lock → meeting room → storeroom, and back from each detour.
    const legs = [[-7, 0, -6.5, -1.4], [-6.5, -1.4, -6.5, -4.6], [-6.5, -4.6, -2.2, -3.9], [-2.2, -3.9, 7, 0.2], [7, 0.2, -5.65, 3.2], [-5.65, 3.2, 5, 3.8]];
    const metres = legs.reduce((sum, [a, b, c, d]) => sum + Math.abs(c! - a!) + Math.abs(d! - b!), 0);
    expect(metres * room.battery!.perMetre * 1.3).toBeLessThan(room.battery!.capacity);
  });
});

describe('Démo 3 · Laboratoire', () => {
  it('se joue de bout en bout : manivelle et miroir, détecteur, photo projetée sur le lecteur', () => {
    const world = new World(optiqueRoom());
    settle(world);
    expect(world.active('detecteur')).toBe(false);
    at(world, -1, 0.35);
    expect(use(world, 'manivelle')).toBe(true);
    settle(world, 0.5);
    expect(world.active('detecteur')).toBe(true);
    settle(world, 2);
    expect(world.active('plan-door-porte-technique')).toBe(true);
    // The photo of the cyan plate, projected onto the reader of the technical room.
    expect(world.apply({ type: 'photo', content: { code: OPTIQUE_PHOTO, images: [], throwRatio: 1.5, aspect: 4 / 3 } })).toBe(true);
    at(world, 6.7, -2, -Math.PI / 2);
    expect(world.apply({ type: 'projector', on: true })).toBe(true);
    settle(world, 0.2);
    expect(world.active('lecteur')).toBe(true);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });
});

describe('Démo 4 · Hangar', () => {

  it('se joue de bout en bout : deux disquettes, escalier, console, passage bas, capteur, saut sur le seuil, sortie', () => {
    const world = new World(hangarRoom());
    settle(world);
    expect(world.apply({ type: 'jump' }), 'pas de saut avant le module').toBe(false);
    expect(world.apply({ type: 'lamp' }), 'pas de lampe avant le module').toBe(false);
    at(world, 1.2, -2.4);
    expect(use(world, 'disquette-lampe')).toBe(true);
    // Up the stairs to the mezzanine.
    at(world, -5, 0);
    drive(world, 0, -1, 3);
    expect(world.player[1]).toBeCloseTo(MEZZANINE, 2);
    at(world, -5.4, -2.6);
    expect(use(world, 'disquette-saut')).toBe(true);
    // Back on the hall floor (the lift's own test is below).
    world.player[1] = 0;
    at(world, 0, -3);
    expect(world.apply({ type: 'console', entity: 'console', op: 'power-on' })).toBe(true);
    settle(world, 3);
    for (const disk of ['disquette-lampe', 'disquette-saut']) {
      if (world.consoles.get('console')?.disk) expect(world.apply({ type: 'console', entity: 'console', op: 'eject' })).toBe(true);
      expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: disk })).toBe(true);
      settle(world, 1);
    }
    expect(world.can('jump') && world.can('lamp')).toBe(true);
    expect(world.can('camera')).toBe(false);
    // Through the crawl passage into the dark storeroom, its switch.
    at(world, 5, -2, -Math.PI / 2);
    drive(world, 1, 0, 2.5);
    expect(world.player[0]).toBeGreaterThan(6.5);
    // The lamp on the sensor: the exit unlocks, and stays so once the lamp is off.
    at(world, 9, -2.6);
    expect(world.apply({ type: 'lamp' })).toBe(true);
    settle(world, 1);
    expect(world.active('capteur')).toBe(true);
    world.apply({ type: 'lamp' });
    settle(world, 1);
    expect(world.active('capteur')).toBe(false);
    // The office threshold: blocked by driving, a hop gets onto it.
    at(world, 4.6, 2, -Math.PI / 2);
    drive(world, 1, 0, 1.5);
    expect(world.player[0]).toBeLessThan(5.3);
    expect(world.apply({ type: 'jump' })).toBe(true);
    drive(world, 1, 0, 3);
    expect(world.player[0]).toBeGreaterThan(6.5);
    expect(world.canExit(world.room.entities.find(entity => entity.id === 'sortie')!)).toBe(true);
    expect(world.objectiveProgress?.complete).toBe(true);
  });

  it('l’ascenseur monte R-01 au niveau de la mezzanine', () => {
    const world = new World(hangarRoom());
    at(world, -3.55, -2.6);
    settle(world, 4);
    expect(world.player[1]).toBeCloseTo(MEZZANINE, 1);
  });
});
