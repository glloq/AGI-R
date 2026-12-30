// « Personnages » (docs/238 § 6) : ampleur, étapes, place d'un personnage ajouté depuis la liste.
import { describe, expect, it } from 'vitest';
import { newClip } from '../src/content/animation/edit';
import { amplify, amplitude, builtMoves, castable, moveClip, placeNear } from '../src/content/built-moves';
import { characterOf } from '../src/content/characters';
import { personnagesRoom } from '../src/content/maps/personnages';
import { entityMotions } from '../src/content/clerk-copy';
import type { Room } from '../src/content/room';
import { createPiece } from '../src/content/pieces';
import { moveKeys } from '../src/apps/move-keys';
import { addStep, nextStep, removeStep, stepAt, stepsOf } from '../src/apps/animation-editor/steps';

const room = personnagesRoom();
const dog = room.entities.find(({ id }) => id === 'chien')!;
const walkOf = async () => moveClip(room, dog, builtMoves(dog)[0]!, await moveKeys(dog, 'goes'))!;

describe('mouvements d’un personnage', () => {
  it('lit la marche du chien en neuf étapes communes à toutes ses pièces', async () => {
    const walk = await walkOf(), steps = stepsOf(walk);
    expect(steps).toHaveLength(9);
    expect(steps.at(-1)).toBeCloseTo(walk.duration);
    for (const track of walk.tracks) if (track.type === 'keys') expect(track.keys).toHaveLength(9);
  });

  it('ajoute une étape sans rien bouger, puis la retire', async () => {
    const walk = await walkOf(), t = nextStep(walk, 0), more = addStep(walk, t);
    expect(stepsOf(more)).toHaveLength(10);
    expect(stepAt(stepsOf(more), t)).toBe(1);
    expect(stepsOf(removeStep(more, t))).toEqual(stepsOf(walk));
    expect(nextStep(walk, 0.01)).toBe(0.01);
    expect(stepsOf(newClip(undefined, 'vide'))).toEqual([]);
  });

  it('change l’ampleur autour du repos, dans la course des pièces', async () => {
    const walk = await walkOf(), rests = new Map((entityMotions(dog, undefined) ?? []).map(({ id, rest = 0 }) => [id, rest]));
    const wide = amplitude(walk, dog.id, rests), small = amplify(walk, dog.id, rests, 0.5);
    expect(amplitude(small, dog.id, rests) / wide).toBeCloseTo(0.5, 1);
    for (const track of amplify(walk, dog.id, rests, 20).tracks) if (track.type === 'keys') for (const { v } of track.keys) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
  });

  it('propose des personnages, chacun posé à une place libre près du départ', () => {
    for (const { choice, is } of castable) {
      const made = createPiece(room, choice, room.spawn[0], room.spawn[2]);
      expect(characterOf(made), choice).toBeDefined();
      expect(is(made), choice).toBe(true);
      const at = placeNear(room, made);
      expect(at, choice).toBeDefined();
    }
  });

  it('trouve sa place même au plus gros, dans la pièce vide d’un niveau neuf', () => {
    const small = { entities: [], spawn: [4, 0, 3], floorPlan: { rooms: [{ id: 'piece', label: 'Pièce', x: 0, z: 0, width: 8, depth: 6 }] } } as unknown as Room;
    for (const { choice } of castable) {
      const made = createPiece(small, choice, 4, 3), at = placeNear(small, made)!;
      expect(at, choice).toBeDefined();
      expect(Math.max(Math.abs(at[0] - 4) - made.size[0] / 2, Math.abs(at[2] - 3) - made.size[2] / 2), choice).toBeGreaterThan(0.5);
    }
  });
});
