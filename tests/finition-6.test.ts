// FINITION-6 (docs/190) : les noms que le plan donne disent les pièces, jamais un identifiant.
import { expect, test } from 'vitest';
import { floorPlanEntities, floorPlanRoom, rebuiltByPlan } from '../src/content/floor-plan';
import { planElementLabel } from '../src/content/floor-plan-element';
import { NEW_SCENE_STYLES } from '../src/content/new-scene-styles';
import { objectTriggers, startsReactions } from '../src/content/reaction-words';
import { surfaceHit } from '../src/runtime/placement';

const plan = NEW_SCENE_STYLES.find(style => style.label === 'Deux pièces et une porte')!.make();

test('porte, zone d’approche et lampes nommées par leurs pièces', () => {
  const entities = floorPlanEntities(plan);
  const label = (id: string) => entities.find(entity => entity.id === id)?.label;
  expect(label('plan-zone-porte-1')).toBe('Approche · Ouest / Est');
  expect(planElementLabel(plan, { kind: 'door', id: 'porte-1' })).toBe('Ouverture · Ouest / Est');
  const lamps = entities.filter(entity => entity.structure === 'light').map(entity => entity.label);
  expect(lamps).toContain('Lumière 2 · Ouest');
  expect(new Set(lamps).size).toBe(lamps.length);
});

test('une pièce renommée renomme sa porte et ses lampes, sauf un nom écrit par l’auteur', () => {
  const room = floorPlanRoom(plan, 'test', 'Test');
  const mine = { ...room, entities: room.entities.map(entity => entity.id === 'plan-light-piece-1-1' ? { ...entity, label: 'Ma lampe' } : entity) };
  const next = rebuiltByPlan(mine, { ...plan, rooms: plan.rooms.map(item => item.label === 'Ouest' ? { ...item, label: 'Hall' } : item) });
  const label = (id: string) => next.entities.find(entity => entity.id === id)?.label;
  expect(label('plan-door-porte-1')).toBe('Porte · Hall / Est');
  expect(label('plan-light-piece-1-2')).toBe('Lumière 2 · Hall');
  expect(label('plan-light-piece-1-1')).toBe('Ma lampe');
});

test('une sortie ne lance une réaction que par son verrou', () => {
  const exit = (locked: boolean) => ({ id: 'sortie', solid: false, mechanism: { type: 'exit', locked } }) as never;
  expect(startsReactions(exit(false))).toBe(false);
  expect(objectTriggers(exit(false))).toEqual([]);
  expect(objectTriggers(exit(true)).map(item => item.value)).toEqual(['turns-on', 'turns-off', 'held']);
});

test('viser à travers une zone d’approche touche le mur ou le sol derrière, jamais la zone', () => {
  const room = floorPlanRoom(plan, 'test', 'Test');
  const zone = room.entities.find(entity => entity.id === 'plan-zone-porte-1')!;
  const [x, y, z] = zone.position;
  expect(surfaceHit(room, [x - zone.size[0], y, z], [1, 0, 0])?.entity.id).toBe('plan-door-porte-1');
  expect(surfaceHit(room, [x - zone.size[0] / 2 + 0.1, y + 1.5, z], [0, -1, 0])?.entity.structure).toBe('floor');
});
