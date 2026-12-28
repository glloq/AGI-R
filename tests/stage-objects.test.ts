// Lot OBJETS-NIVEAUX-2 (docs/206) : socle, rideau, horloge d'une mémoire et ensembles « Scène, course et examens ».
import { describe, expect, it } from 'vitest';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { insertPrefab } from '../src/content/prefabs';
import { applyModel, missingForModel, reactionModels } from '../src/content/reaction-models';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { stagePrefabs } from '../src/content/stage-prefabs';
import type { Room } from '../src/content/room';
import { buildCurtain, buildPlinth, curtainCloths } from '../src/geometry/stage';
import type { EditableMesh } from '../src/geometry/mesh';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const empty = (): Room => createClosedRoom('scene', 'Scène', { width: 8, depth: 8, height: 3 });
const span = (mesh: EditableMesh, axis: number) => {
  const values = mesh.positions.filter((_, index) => index % 3 === axis);
  return [Math.min(...values), Math.max(...values)] as const;
};
const run = (world: World, seconds: number) => { for (let tick = 0; tick < seconds * 30; tick++) world.step(0, 0, 1 / 30); };

describe('socle et rideau', () => {
  it('le socle remplit exactement sa taille, rond comme carré, dans chaque finition', () => {
    for (const kind of [0, 1]) for (const style of [0, 1, 2, 3]) {
      const mesh = buildPlinth({ w: 0.8, d: 0.6, h: 0.5, kind, style });
      for (const [axis, half] of [[0, 0.4], [1, 0.25], [2, 0.3]] as const) {
        expect(span(mesh, axis)[0]).toBeCloseTo(-half, 2);
        expect(span(mesh, axis)[1]).toBeCloseTo(half, 2);
      }
    }
  });
  it('le rideau fermé couvre tout, ouvert il se range de son côté', () => {
    expect(curtainCloths({ w: 2, open: 0, side: 0 })).toEqual([[-1, 0], [0, 1]]);
    const [[from, to]] = curtainCloths({ w: 2, open: 1, side: 1 }) as [[number, number]];
    expect(from).toBe(-1);
    expect(to).toBeCloseTo(-0.64);
    expect(curtainCloths({ w: 2, open: 1, side: 2 })[0]![1]).toBe(1);
    // As many folds open as shut: opening it never adds triangles.
    expect(buildCurtain({ w: 2, h: 2, open: 1 }).faces.length).toBe(buildCurtain({ w: 2, h: 2, open: 0 }).faces.length);
  });
  it('posé depuis le Lab, le rideau laisse passer R-01 et garde sa taille une fois ouvert', () => {
    const curtain = createFormPiece({ entities: [] }, 'curtain', 0, 0);
    expect(curtain.solid).toBe(false);
    expect(withFormChange(curtain, { param: ['open', 0.8] }).size[0]).toBeCloseTo(curtain.size[0]);
  });
});

it('chaque ensemble se pose dans une pièce vide et le niveau reste valable', () => {
  for (const id of Object.keys(stagePrefabs)) expect(() => roomSchema.parse(insertPrefab(empty(), id, [0, 0, 0])), id).not.toThrow();
});

it('le rideau du présentoir s’ouvre et se ferme à son bouton, chaque touche du pupitre allume son voyant', () => {
  const shown = new World(insertPrefab(empty(), 'showcase-curtain', [0, 0, 0]));
  shown.player.splice(0, 3, 1.42, 0, 0.9);
  expect(use(shown, 'showcase-curtain-1-button')).toBe(true);
  expect(shown.active('showcase-curtain-1-shutter')).toBe(true);
  const desk = new World(insertPrefab(empty(), 'symbol-desk', [0, 0, 0]));
  desk.player.splice(0, 3, 0, 0, 0.9);
  expect(use(desk, 'symbol-desk-1-key-star')).toBe(true);
  expect(desk.active('symbol-desk-1-lamp-star')).toBe(true);
  expect(desk.active('symbol-desk-1-lamp-circle')).toBe(false);
});

it('l’estrade et son énigme prête : R-01 dessus, elle le tourne puis monte', () => {
  const model = reactionModels.find(item => item.id === 'turning-stage')!, placed = insertPrefab({ ...empty(), spawn: [0, 0, 3] }, 'turning-stage', [0, 0, 0]);
  expect(missingForModel(placed, model)).toEqual([]);
  const made = applyModel(placed, model);
  if ('refusal' in made) throw new Error(made.refusal);
  const room = roomSchema.parse(made.room);
  const world = new World(room);
  run(world, 0.5);
  world.player.splice(0, 3, 0, 0.12, 0);
  run(world, 6);
  expect(world.signalValue('turning-stage-1-light')).toBe(true);
  expect(world.player[1]).toBeGreaterThan(0.5);
});
