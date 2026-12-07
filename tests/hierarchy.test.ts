import { expect, test } from 'vitest';
import { kitColliders } from '../src/content/asset-kit';
import { attach, carryChildren, descendants, detach, inferParents, sceneTree, supportOf } from '../src/content/hierarchy';
import { type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { rotateEntity } from '../src/content/room-edit';

const shell = createClosedRoom('h', 'Hiérarchie', { width: 5, depth: 5, height: 2.5 });
const tableSize: Entity['size'] = [1.2, 0.75, 0.7];
const table = { id: 'table', label: 'Table', position: [0, 0.375, 0], size: tableSize, color: '#b08d63', solid: true, model: 'table', colliders: kitColliders('table', tableSize) } as Entity;
const paper = { id: 'paper', label: 'Papier', position: [0.3, 0.755, 0.1], size: [0.21, 0.01, 0.3], color: '#ffffff', solid: true } as Entity;
const poster = { id: 'poster', label: 'Affiche', position: [0, 1.5, -2.495], size: [0.6, 0.8, 0.01], color: '#2a6f9a', solid: false,
  mechanism: { type: 'decal', facing: '+z', content: 'artwork', artwork: 'landscape', frame: 'none', clue: false, reveal: 'always' } } as Entity;
const lamp = { id: 'lamp', label: 'Plafonnier', position: [1, 2.46, 1], size: [0.8, 0.08, 0.4], color: '#fff6e0', solid: false,
  mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 5, range: 6, on: true, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false } } as Entity;
const room: Room = roomSchema.parse({ ...shell, entities: [...shell.entities, table, paper, poster, lamp] });

test('les liaisons se déduisent des contacts : papier sur table, table au sol, affiche au mur, plafonnier au plafond', () => {
  expect(supportOf(room.entities, paper)).toBe('table');
  expect(supportOf(room.entities, table)).toBe('floor');
  expect(supportOf(room.entities, poster)).toBe('north');
  expect(supportOf(room.entities, lamp)).toBe('ceiling');
  // Walls and slabs stay roots.
  expect(supportOf(room.entities, room.entities.find(entity => entity.id === 'north')!)).toBeUndefined();
  const linked = roomSchema.parse(inferParents(room));
  const tree = sceneTree(linked.entities);
  const floor = tree.find(node => node.entity.id === 'floor')!;
  expect(floor.children.map(node => node.entity.id)).toContain('table');
  expect(floor.children.find(node => node.entity.id === 'table')!.children.map(node => node.entity.id)).toEqual(['paper']);
  expect(descendants(linked.entities, ['floor'])).toEqual(expect.arrayContaining(['table', 'paper']));
});

test('lier refuse une boucle ; délier rend l’objet racine ; le schéma valide les liaisons', () => {
  const linked = attach(attach(room, ['paper'], 'table'), ['table'], 'floor');
  expect(() => attach(linked, ['table'], 'paper')).toThrow(/circulaire/);
  expect(detach(linked, ['paper']).entities.find(entity => entity.id === 'paper')!.parent).toBeUndefined();
  expect(roomSchema.safeParse(linked).success).toBe(true);
  expect(roomSchema.safeParse({ ...linked, entities: linked.entities.map(entity => entity.id === 'table' ? { ...entity, parent: 'paper' } : entity) }).success).toBe(false);
  expect(roomSchema.safeParse({ ...linked, entities: linked.entities.map(entity => entity.id === 'paper' ? { ...entity, parent: 'ghost' } : entity) }).success).toBe(false);
});

test('déplacer ou tourner le parent emporte ses enfants ; un enfant édité lui-même ne bouge pas deux fois', () => {
  const linked = attach(attach(room, ['paper'], 'table'), ['table'], 'floor');
  const moved = { ...linked, entities: linked.entities.map(entity => entity.id === 'table' ? { ...entity, position: [1, 0.375, 0.5] as Entity['position'] } : entity) };
  const carried = carryChildren(linked, moved);
  expect(carried.entities.find(entity => entity.id === 'paper')!.position).toEqual([1.3, 0.755, 0.6]);
  // A quarter turn of the table turns the paper about the table centre (+X goes to −Z).
  const turned = { ...linked, entities: linked.entities.map(entity => entity.id === 'table' ? rotateEntity(entity, 1) : entity) };
  const paperAfter = carryChildren(linked, turned).entities.find(entity => entity.id === 'paper')!;
  expect(paperAfter.position[0]).toBeCloseTo(0.1, 6);
  expect(paperAfter.position[2]).toBeCloseTo(-0.3, 6);
  expect(paperAfter.size).toEqual([0.3, 0.01, 0.21]);
  // Both moved by the same edit: the child keeps its own new place.
  const both = { ...linked, entities: linked.entities.map(entity => entity.id === 'table' || entity.id === 'paper'
    ? { ...entity, position: [entity.position[0] + 1, entity.position[1], entity.position[2]] as Entity['position'] } : entity) };
  expect(carryChildren(linked, both).entities.find(entity => entity.id === 'paper')!.position).toEqual([1.3, 0.755, 0.1]);
  // Deleting the parent detaches its children.
  const deleted = { ...linked, entities: linked.entities.filter(entity => entity.id !== 'table') };
  expect(carryChildren(linked, deleted).entities.find(entity => entity.id === 'paper')!.parent).toBeUndefined();
});
