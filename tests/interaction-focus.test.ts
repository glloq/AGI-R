import { expect, test } from 'vitest';
import { focusRoom } from './fixtures/scenes/focus-lab';
import { affordanceKey, crankIndex, detentIndex, reading } from '../src/runtime/affordance';
import { replay, type ReplayEntry } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { act } from './hands-kit';

function at(world: World, x: number, z: number, heading = 0) {
  world.player.splice(0, 3, x, 0, z);
  world.heading = heading;
  world.drive(0, 0, 1 / 30);
}

test('cibles : commandes d’abord, puis lectures, chaque groupe du plus proche au plus loin', () => {
  const world = new World(focusRoom());
  const ids = world.interactables().map(entity => entity.id);
  expect(ids.slice(0, 2)).toEqual(['crank', 'lever']);
  expect(world.nearestInteractable()?.id).toBe('crank');
  // The plaque is read from sight range, not from the gripper's reach.
  expect(ids).toContain('plaque');
  expect(ids).not.toContain('terminal');
  // Same order every time (distance, then the later one in the room).
  expect(world.interactables().map(entity => entity.id)).toEqual(ids);
});

test('manivelle : le panneau décrit le cadran et choisit un cran précis, en avant comme en arrière', () => {
  const world = new World(focusRoom());
  expect(world.affordance('crank')).toEqual({ kind: 'dial', axis: 'z', stops: 8, index: 0 });
  expect(act(world, { type: 'set-step', entity: 'crank', index: 3 })).toBe(true);
  // v16: the crank sends its step (index + 1), not an angle (docs/35).
  expect(world.signalValue('crank')).toBe(4);
  expect(world.active('crank-lamp')).toBe(true);
  expect(world.affordance('crank')).toMatchObject({ index: 3 });
  // Back one step directly: no full turn needed.
  expect(act(world, { type: 'set-step', entity: 'crank', index: 2 })).toBe(true);
  expect(world.active('crank-lamp')).toBe(false);
  // Out of range, not an integer, or already there: refused without change.
  expect(act(world, { type: 'set-step', entity: 'crank', index: 8 })).toBe(false);
  expect(act(world, { type: 'set-step', entity: 'crank', index: 1.5 })).toBe(false);
  expect(act(world, { type: 'set-step', entity: 'crank', index: 2 })).toBe(false);
  // E still advances one step (old rooms, replays and campaign tests keep working).
  expect(act(world, { type: 'interact', entity: 'crank' })).toBe(true);
  expect(world.affordance('crank')).toMatchObject({ index: 3 });
});

test('levier : choix direct d’un cran, puis E repart de ce cran', () => {
  const world = new World(focusRoom());
  expect(world.affordance('lever')).toEqual({ kind: 'detents', axis: 'x', angles: [-0.6, 0, 0.6], index: 0 });
  expect(act(world, { type: 'set-step', entity: 'lever', index: 2 })).toBe(true);
  expect(world.active('lever-lamp')).toBe(true);
  expect(act(world, { type: 'interact', entity: 'lever' })).toBe(true);
  expect(world.signalValue('lever')).toBe(2);
  expect(act(world, { type: 'set-step', entity: 'lever', index: 3 })).toBe(false);
  // The detent survives a snapshot round trip.
  const restored = World.restore(focusRoom(), JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(restored.affordance('lever')).toMatchObject({ index: 1 });
});

test('hors de portée ou derrière un obstacle, le panneau et ses actions sont refusés', () => {
  const world = new World(focusRoom());
  at(world, 0, -1.5);
  expect(world.affordance('crank')).toBeUndefined();
  expect(act(world, { type: 'set-step', entity: 'crank', index: 3 })).toBe(false);
  expect(world.signalValue('crank')).toBe(1);
});

test('une commande à portée mais pas la plus proche reste utilisable (choix de cible)', () => {
  const world = new World(focusRoom());
  expect(world.nearestInteractable()?.id).toBe('crank');
  expect(act(world, { type: 'interact', entity: 'lever' })).toBe(true);
  expect(act(world, { type: 'set-step', entity: 'lever', index: 2 })).toBe(true);
});

test('console : opérations explicites, choix de la disquette, refus motivés', () => {
  const world = new World(focusRoom());
  at(world, 1.0, 0.35, 0);
  expect(act(world, { type: 'interact', entity: 'disk-access' })).toBe(true);
  at(world, 1.4, 0.35, 0);
  expect(act(world, { type: 'interact', entity: 'disk-note' })).toBe(true);
  at(world, 1.4, -0.3, 0);
  expect(world.affordance('console')).toMatchObject({ kind: 'console', power: false, carried: [{ id: 'disk-access' }, { id: 'disk-note' }] });
  // Off: nothing goes in.
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disk-note' })).toBe(false);
  expect(world.apply({ type: 'console', entity: 'console', op: 'power-on' })).toBe(true);
  expect(world.apply({ type: 'console', entity: 'console', op: 'power-on' })).toBe(false);
  // The second floppy, chosen explicitly (E alone would take the first one).
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disk-note' })).toBe(true);
  expect(world.consoles.get('console')?.disk).toBe('disk-note');
  expect(world.affordance('console')).toMatchObject({ disk: { id: 'disk-note', text: 'Le code du terminal est sur la manivelle.', accepted: false } });
  // Slot taken; an item that is not carried or not a floppy is refused.
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disk-access' })).toBe(false);
  expect(world.apply({ type: 'console', entity: 'console', op: 'eject' })).toBe(true);
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'crank' })).toBe(false);
  expect(world.apply({ type: 'console', entity: 'console', op: 'insert', item: 'disk-access' })).toBe(true);
  expect(world.active('console')).toBe(true);
  // Powering off keeps the floppy inside and drops the output.
  expect(world.apply({ type: 'console', entity: 'console', op: 'power-off' })).toBe(true);
  expect(world.consoles.get('console')?.disk).toBe('disk-access');
  expect(world.active('console')).toBe(false);
  expect(world.apply({ type: 'console', entity: 'console', op: 'eject' })).toBe(false);
});

test('lecture : texte de la fiche, consigne peinte reprise telle quelle, jamais hors de vue', () => {
  const room = focusRoom();
  const plaque = room.entities.find(entity => entity.id === 'plaque')!;
  expect(reading(plaque)).toEqual({ title: 'Plaque gravée', text: 'Levier : cran haut. Manivelle : trois crans.', artwork: undefined, decal: undefined });
  const note = room.entities.find(entity => entity.id === 'note')!;
  expect(reading(note)?.decal?.document?.title).toBe('Consigne');
  expect(reading(room.entities.find(entity => entity.id === 'crank')!)).toBeUndefined();
  const world = new World(room);
  expect(world.affordance('plaque')).toEqual({ kind: 'read' });
  at(world, 0, -1.6);
  expect(world.interactables().map(entity => entity.id)).toContain('note');
  // Reading is not an action: E on a plaque changes nothing.
  expect(act(world, { type: 'interact', entity: 'note' })).toBe(false);
});

test('index et clé : angles quelconques ramenés au cran, clé stable', () => {
  expect(crankIndex(-Math.PI / 2, 8)).toBe(6);
  expect(crankIndex(4 * Math.PI + 0.01, 8)).toBe(0);
  expect(detentIndex(0.55, [-0.6, 0, 0.6])).toBe(2);
  expect(affordanceKey({ kind: 'dial', axis: 'z', stops: 8, index: 1 })).toBe(affordanceKey({ kind: 'dial', axis: 'z', stops: 8, index: 1 }));
});

test('les actions des panneaux se rejouent à l’identique', () => {
  const entries: ReplayEntry[] = [
    { tick: 2, actions: [{ type: 'set-step', entity: 'crank', index: 3 }] },
    { tick: 5, actions: [{ type: 'set-step', entity: 'lever', index: 2 }] },
    { tick: 9, drive: [1, 0] },
  ];
  const a = replay(focusRoom(), entries, 30).snapshot();
  const b = replay(focusRoom(), entries, 30).snapshot();
  expect(a).toEqual(b);
  expect(a.outputs.crank).toBe(4);
  expect(a.outputs.lever).toBe(3);
});
