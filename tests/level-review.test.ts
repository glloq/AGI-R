import { expect, test } from 'vitest';
import { floorPlanRoom } from '../src/content/floor-plan';
import { labCatalog } from '../src/content/lab-catalog';
import { idleMechanisms, levelEnds, roomsOutOfReach } from '../src/content/level-play-checks';
import { levelReview, reviewCount } from '../src/content/level-review';
import { NEW_SCENE_STYLES } from '../src/content/new-scene-styles';
import { readRoom, roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { animatedRoom, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const exit = (locked: boolean) => ({ id: 'x', label: 'Sortie', position: [2, 0.04, 2], size: [0.6, 0.08, 0.3], color: '#7ee0a1', solid: false, mechanism: { type: 'exit', locked } });
const make = (entities: unknown[], more: Record<string, unknown> = {}, links: unknown[] = []): Room =>
  roomSchema.parse({ ...animatedRoom({ entities, links }), ...more });
const reaction = (steps: unknown[]) => [{ id: 'r', label: 'Ouvrir', when: [{ on: 'activated', entity: 's' }], do: steps }];

test('une porte que rien n’ouvre et un interrupteur sans effet sont signalés, sur le bon objet', () => {
  const room = make([toggle('s'), door('d')]);
  expect(idleMechanisms(room).map(item => item.entity).sort()).toEqual(['d', 's']);
  const review = levelReview(room);
  expect(review.filter(item => item.entity === 'd').map(item => item.text)).toEqual(['« Porte » reste fermée : rien ne l’ouvre.']);
  expect(reviewCount(review).warnings).toBeGreaterThanOrEqual(2);
});

test('un fil, une réaction ou un objectif suffit : plus rien à signaler', () => {
  expect(idleMechanisms(make([toggle('s'), door('d')], {}, [{ from: 's', to: 'd', input: 'in' }]))).toEqual([]);
  expect(idleMechanisms(make([toggle('s'), door('d')], { reactions: reaction([{ do: 'set', entity: 'd', input: 'in', value: true }]) }))).toEqual([]);
  const watched = make([toggle('s')], { objectives: { order: 'any', steps: [{ id: 'o', signal: 's', expected: true }] } });
  expect(idleMechanisms(watched)).toEqual([]);
});

test('une porte seulement écoutée par une réaction reste une porte que rien n’ouvre', () => {
  const room = make([toggle('s'), door('d')], { reactions: [{ id: 'r', label: 'Bruit', when: [{ on: 'activated', entity: 's' }], if: { mode: 'all', terms: [{ entity: 'd', is: true }] }, do: [{ do: 'sound', cue: 'click' }] }] });
  expect(idleMechanisms(room).map(item => item.entity)).toEqual(['d']);
});

test('fin du niveau : à finir, jamais compté comme un problème ; une sortie verrouillée sans clé est un avertissement', () => {
  const empty = make([]);
  expect(levelEnds(empty)).toBe(false);
  expect(levelReview(empty).filter(item => item.severity === 'todo')).toHaveLength(1);
  expect(reviewCount(levelReview(empty).filter(item => item.severity === 'todo'))).toMatchObject({ errors: 0, warnings: 0, todo: 1, text: '✓ Aucun problème détecté' });
  expect(levelEnds(make([exit(false)]))).toBe(true);
  expect(idleMechanisms(make([exit(false)]))).toEqual([]);
  expect(idleMechanisms(make([exit(true)])).map(item => item.entity)).toEqual(['x']);
});

test('une pièce sans aucune ouverture est signalée ; les styles de départ se parcourent en entier', () => {
  for (const style of NEW_SCENE_STYLES) {
    const room = floorPlanRoom(style.make(), 'essai', style.label);
    expect(roomsOutOfReach(room), style.id).toEqual([]);
    const plan = room.floorPlan!;
    if (style.id !== 'doors') continue;
    const walled = floorPlanRoom({ ...plan, doors: [] }, 'essai', style.label);
    expect(roomsOutOfReach(walled), style.id).toHaveLength(1);
    const item = levelReview(walled).find(entry => entry.text.startsWith('R-01 ne peut pas entrer'))!;
    expect(walled.entities.find(entity => entity.id === item.entity)?.structure).toBe('floor');
  }
});

test('cartes d’exemple : toutes les pièces se rejoignent', async () => {
  for (const scene of labCatalog) expect(roomsOutOfReach(readRoom(await scene.load())), scene.key).toEqual([]);
});
