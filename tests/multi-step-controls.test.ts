import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { numberControlsRoom } from './fixtures/scenes/number-controls-lab';
import { World } from '../src/runtime/world';
import { actionSpots } from '../src/runtime/action-spots';
import { selectorAngle } from '../src/content/selector-face';
import { act } from './hands-kit';

/** The robot in front of a control (north of it, facing it). */
function at(world: World, x: number, z: number) {
  world.player.splice(0, 3, x, 0, z);
  world.heading = 0;
  world.drive(0, 0, 1 / 30);
}

describe('commandes à plusieurs crans (SN-3, schéma v18)', () => {
  it('une salle v17 migre sans autre changement que la version', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(18);
    const old = { ...fixture, schemaVersion: 17 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
  });

  it('schéma : un nom par cran du bouton, deux positions au moins pour le sélecteur, six chiffres au plus', () => {
    const room = (mechanism: unknown) => roomSchema.safeParse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION, entities: [...fixture.entities,
      { id: 'multi-step', label: 'Commande', position: [0, 0.4, 0], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism }] });
    expect(room({ type: 'step-button', count: 3, labels: ['A', 'B', 'C'] }).success).toBe(true);
    expect(room({ type: 'step-button', count: 3, labels: ['A', 'B'] }).success).toBe(false);
    expect(room({ type: 'selector', axis: 'z', labels: ['Seul'] }).success).toBe(false);
    expect(room({ type: 'keypad', digits: 7 }).success).toBe(false);
  });

  it('sélecteur : E passe à la position suivante, le panneau choisit une position par son nom', () => {
    const world = new World(numberControlsRoom());
    at(world, -2, 0.78);
    expect(world.affordance('selector')).toEqual({ kind: 'choices', labels: ['Arrêt', 'Lent', 'Rapide'], index: 0 });
    expect(act(world, { type: 'interact', entity: 'selector' })).toBe(true);
    expect(world.signalValue('selector')).toBe(2);
    expect(act(world, { type: 'set-step', entity: 'selector', index: 2 })).toBe(true);
    expect(world.active('fast-lamp')).toBe(true);
    // The last of three: an eighth of a turn clockwise from the top.
    expect(world.angle('selector')).toBeCloseTo(-Math.PI / 4, 9);
    // Back to the first one after the last.
    expect(act(world, { type: 'interact', entity: 'selector' })).toBe(true);
    expect(world.signalValue('selector')).toBe(1);
    expect(act(world, { type: 'set-step', entity: 'selector', index: 3 })).toBe(false);
  });

  it('sélecteur aux noms écrits autour : E le tourne dans un sens, T dans l’autre, sans panneau (docs/195)', () => {
    const room = numberControlsRoom();
    const entities = room.entities.map(entity => entity.id === 'selector' && entity.mechanism?.type === 'selector' ? { ...entity, mechanism: { ...entity.mechanism, face: { title: 'Vitesse' } } } : entity);
    const world = new World({ ...room, entities });
    at(world, -2, 0.78);
    const selector = world.room.entities.find(entity => entity.id === 'selector')!;
    expect(world.affordance('selector')).toEqual({ kind: 'direct' });
    expect(actionSpots(world, { targets: [selector], target: selector, firstPerson: false }).buttons.map(spot => `${spot.act} ${spot.verb}`)).toEqual(['use Tourner', 'back Autre sens']);
    // A short press: one position. Back from the first: the last, it goes round.
    for (const [back, expected] of [[false, 2], [true, 1], [true, 3], [false, 1]] as const) {
      expect(world.apply({ type: 'operate', entity: 'selector', on: true, back })).toBe(true);
      for (let i = 0; i < 5; i++) world.drive(0, 0, 1 / 30);
      expect(world.apply({ type: 'operate', entity: 'selector', on: false })).toBe(true);
      expect(world.signalValue('selector')).toBe(expected);
    }
    // Held, it goes on, slowly enough to stop on a position; a save in the middle is taken up again.
    world.apply({ type: 'operate', entity: 'selector', on: true });
    const restored = World.restore({ ...room, entities }, JSON.parse(JSON.stringify(world.snapshot())))!;
    for (const one of [world, restored]) {
      for (let i = 0; i < 15; i++) one.drive(0, 0, 1 / 30);
      expect(one.signalValue('selector')).toBe(3);
    }
  });

  it('les positions d’un sélecteur : en éventail autour du haut, dans le sens des aiguilles, jamais l’une sur l’autre', () => {
    for (let count = 2; count <= 12; count++) {
      const angles = Array.from({ length: count }, (_, index) => selectorAngle(count, index));
      expect(angles[0]! + angles.at(-1)!).toBeCloseTo(0, 9);
      expect(angles.at(-1)! - angles[0]!).toBeLessThanOrEqual(1.5 * Math.PI + 1e-9);
      for (let i = 1; i < count; i++) expect(angles[i]! - angles[i - 1]!).toBeGreaterThan(0.4);
    }
  });

  it('bouton à crans et levier : la somme de leurs crans ouvre la porte', () => {
    const world = new World(numberControlsRoom());
    at(world, -0.35, 0.85);
    // Step button on 3 (two presses) + lever on 2 = 5.
    expect(world.affordance('button')).toEqual({ kind: 'direct' });
    act(world, { type: 'interact', entity: 'button' });
    act(world, { type: 'interact', entity: 'button' });
    expect(world.signalValue('button')).toBe(3);
    expect(world.active('door')).toBe(false);
    at(world, 0.35, 0.85);
    expect(act(world, { type: 'set-step', entity: 'lever', index: 1 })).toBe(true);
    expect(world.signalValue('sum')).toBe(5);
    expect(world.active('door')).toBe(true);
  });

  it('clavier : le nombre validé est envoyé, hors des chiffres permis ou hors de portée il est refusé', () => {
    const world = new World(numberControlsRoom());
    expect(act(world, { type: 'enter-number', entity: 'keypad', value: 417 })).toBe(false);
    at(world, 2, 0.2);
    expect(world.affordance('keypad')).toEqual({ kind: 'keypad', digits: 3, value: 0 });
    // E alone does nothing: the number is typed in the panel.
    expect(act(world, { type: 'interact', entity: 'keypad' })).toBe(false);
    expect(act(world, { type: 'enter-number', entity: 'keypad', value: 1000 })).toBe(false);
    expect(act(world, { type: 'enter-number', entity: 'keypad', value: 4.5 })).toBe(false);
    expect(act(world, { type: 'enter-number', entity: 'keypad', value: 416 })).toBe(true);
    expect(world.active('safe')).toBe(false);
    expect(act(world, { type: 'enter-number', entity: 'keypad', value: 417 })).toBe(true);
    expect(world.active('safe')).toBe(true);
    expect(world.affordance('keypad')).toMatchObject({ value: 417 });
    // The number survives a snapshot round trip.
    const restored = World.restore(numberControlsRoom(), JSON.parse(JSON.stringify(world.snapshot())))!;
    expect(restored.signalValue('keypad')).toBe(417);
  });
});
