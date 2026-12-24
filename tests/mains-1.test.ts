// Lot MAINS-1 : les mains de R-01 sont une famille chargée à la demande (docs/153), et la main qui
// tient un objet est un état du jeu, que le modèle montre sans le choisir.
import { expect, test, vi } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { familiesOf, familyLoaded } from '../src/runtime/families';
import { Gripper, handsFor } from '../src/runtime/gripper';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';

type Thing = { id: string; position: [number, number, number]; size: [number, number, number] };
const small = (id: string, x: number): Thing => ({ id, position: [x, 0.04, -0.4], size: [0.08, 0.08, 0.08] });
const WIDE: Thing = { id: 'large', position: [0, 0.06, -0.4], size: [0.2, 0.12, 0.1] };

/** A closed room, R-01 at its centre facing −Z, with these things to take 40 cm ahead (none: nothing to take). */
function room(things: readonly Thing[], closed: typeof createClosedRoom = createClosedRoom) {
  const shell = closed('mains', 'Mains', { width: 4, depth: 4, height: 2.6 });
  return {
    ...shell,
    // Neither camera nor projector: the room asks for no other family than the hands.
    settings: { capabilities: { camera: 'off', projector: 'off' } },
    entities: [...shell.entities, ...things.map(thing => ({ ...thing, label: thing.id, color: '#d8a45f', solid: false, grippable: true }))],
  };
}

test('la famille « mains » n’est demandée que par une salle qui a quelque chose à prendre', () => {
  expect(familiesOf(room([]))).toEqual([]);
  expect(familiesOf(room([small('objet', 0)]))).toEqual(['hands']);
  // Read in the document before it is validated: any thing marked, wherever it is.
  expect(familiesOf({ entities: [{ grippable: true }] })).toContain('hands');
  expect(familiesOf({ entities: [{ grippable: false }] })).not.toContain('hands');
});

test('sans sa famille, une salle à objet refuse de démarrer ; une salle sans objet se joue, se sauve et se reprend', async () => {
  vi.resetModules();
  const fresh = await import('../src/runtime/families');
  const { World: LeanWorld } = await import('../src/runtime/world');
  const { createClosedRoom: closed } = await import('../src/content/room-builder');
  expect(fresh.familyLoaded('hands')).toBe(false);
  expect(() => new LeanWorld(room([small('objet', 0)], closed))).toThrow(/Mécanisme non chargé : mains de R-01/);

  const empty = new LeanWorld(room([], closed));
  // G finds nothing, as in a room loaded with everything; R-01 holds nothing and nothing turns.
  expect(empty.gripTarget).toBeUndefined();
  expect(empty.toggleGrip()).toBe('empty');
  expect(empty.heldObject).toBeUndefined();
  expect(empty.heldBy).toBeUndefined();
  expect(empty.turning).toBeUndefined();
  expect(empty.rotateGrip(1)).toBe(false);
  for (let tick = 0; tick < 30; tick++) empty.step(0, -1, 1 / 30);
  const saved = empty.snapshot();
  expect(saved.gripper).toEqual({ held: null, pickupHeading: 0, placements: {}, angles: {} });
  // The same save as the world with every family, and it is taken up again.
  const full = new World(room([]));
  for (let tick = 0; tick < 30; tick++) full.step(0, -1, 1 / 30);
  expect(JSON.parse(JSON.stringify(saved))).toEqual(JSON.parse(JSON.stringify(full.snapshot())));
  expect(LeanWorld.restore(room([], closed), JSON.parse(JSON.stringify(saved)))).toBeDefined();
  // A save that holds a thing this room does not have is refused, not played with empty hands.
  const holding = { ...JSON.parse(JSON.stringify(saved)), gripper: { held: 'objet', pickupHeading: 0, placements: {}, angles: {} } };
  expect(LeanWorld.restore(room([], closed), holding)).toBeUndefined();

  await fresh.families.load([room([small('objet', 0)], closed)]);
  expect(fresh.familyLoaded('hands')).toBe(true);
  expect(new LeanWorld(room([small('objet', 0)], closed)).toggleGrip()).toBe('picked');
});

test('les tests enregistrent la famille, comme le Studio', () => {
  expect(familyLoaded('hands')).toBe(true);
});

test('la main qui prend : celle du côté de l’objet, la droite droit devant, les deux pour un objet large', () => {
  expect(handsFor({ size: [0.08, 0.08, 0.08] }, -0.12)).toBe('L');
  expect(handsFor({ size: [0.08, 0.08, 0.08] }, 0.12)).toBe('R');
  expect(handsFor({ size: [0.08, 0.08, 0.08] }, 0)).toBe('R');
  // Within a millimetre of the axis, rounding does not choose the hand.
  expect(handsFor({ size: [0.08, 0.08, 0.08] }, -1e-9)).toBe('R');
  // Wider than 12 cm along x or z, whatever its side; its height does not count.
  expect(handsFor({ size: [0.2, 0.05, 0.05] }, -0.3)).toBe('both');
  expect(handsFor({ size: [0.05, 0.05, 0.2] }, 0.3)).toBe('both');
  expect(handsFor({ size: [0.05, 0.24, 0.05] }, 0.3)).toBe('R');

  for (const [thing, by] of [[small('gauche', -0.12), 'L'], [small('droite', 0.12), 'R'], [small('devant', 0), 'R'], [WIDE, 'both']] as const) {
    const world = new World(room([thing]));
    expect(world.heldBy, thing.id).toBeUndefined();
    expect(world.toggleGrip(), thing.id).toBe('picked');
    expect(world.heldBy, thing.id).toBe(by);
    expect(world.toggleGrip(), thing.id).toBe('placed');
    expect(world.heldBy, thing.id).toBeUndefined();
  }
});

test('le côté se compte dans le repère du robot : tourné d’un demi-tour, la gauche du monde est sa droite', () => {
  const world = new World(room([{ ...small('objet', -0.12), position: [-0.12, 0.04, 0.4] }]));
  world.heading = Math.PI;
  expect(world.toggleGrip()).toBe('picked');
  expect(world.heldBy).toBe('R');
});

test('la main tenue est dans la sauvegarde ; une sauvegarde d’avant MAINS-1 se reprend', () => {
  const things = [small('gauche', -0.12)];
  const world = new World(room(things));
  expect(world.snapshot().gripper).not.toHaveProperty('by');
  world.toggleGrip();
  const saved: WorldSnapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(saved.gripper).toMatchObject({ held: 'gauche', by: 'L' });
  expect(World.restore(room(things), saved)?.heldBy).toBe('L');

  // Before MAINS-1 the save did not say which hand: the right one, both for a wide thing.
  const { by: _by, ...before } = saved.gripper;
  void _by;
  expect(World.restore(room(things), { ...saved, gripper: before })?.heldBy).toBe('R');
  const wide = new World(room([WIDE]));
  wide.toggleGrip();
  const { by: _both, ...old } = JSON.parse(JSON.stringify(wide.snapshot())).gripper;
  void _both;
  expect(World.restore(room([WIDE]), { ...JSON.parse(JSON.stringify(wide.snapshot())), gripper: old })?.heldBy).toBe('both');

  // A hand that holds nothing is not a state of the game.
  expect(World.restore(room(things), { ...saved, gripper: { ...before, held: null, by: 'L' } })).toBeUndefined();
});

test('une prise refusée par la salle ne laisse aucune main prise ; une pose annulée rend la main', () => {
  const hands = new Gripper();
  const thing = { ...small('objet', 0.12), label: 'objet', color: '#d8a45f', solid: false, grippable: true as const };
  hands.take(thing, 0, 0.12);
  expect(hands.by()).toBe('R');
  hands.release();
  expect(hands.held).toBeUndefined();
  expect(hands.by()).toBeUndefined();
  hands.take(thing, 0, -0.12);
  const undo = hands.place(thing, [0, 0.04, -0.4], 0);
  expect(hands.by()).toBeUndefined();
  undo();
  expect(hands.held).toBe(thing);
  expect(hands.by()).toBe('L');
});
