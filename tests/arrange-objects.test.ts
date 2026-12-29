import { expect, test } from 'vitest';
import { createPiece } from '../src/content/pieces';
import type { Entity, Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { replaceChoices, withReplaced } from '../src/runtime/replace-object';
import { tidy, withPlaces } from '../src/runtime/tidy-objects';

const base = () => createClosedRoom('essai', 'Essai', { width: 8, depth: 6, height: 2.6 });
const add = (room: Room, value: string, x: number, z: number, more: Partial<Entity> = {}): Room => ({ ...room, entities: [...room.entities, { ...createPiece(room, value, x, z), ...more } as Entity] });
const ids = (room: Room, start: string) => room.entities.filter(entity => entity.id.startsWith(start)).map(entity => entity.id);
const at = (room: Room, id: string) => room.entities.find(entity => entity.id === id)!;

test('à égale distance : les deux bouts restent, les autres se rangent entre eux', () => {
  let room = base();
  for (const [x, z] of [[-3, 0], [-2.2, 0.2], [0.5, -0.1], [3, 0]] as const) room = add(room, 'kit:chair', x, z);
  const names = ids(room, 'chair');
  const { places, reason } = tidy(room, names, 'spread');
  expect(reason).toBeUndefined();
  const next = withPlaces(room, places);
  expect(names.map(id => at(next, id).position[0])).toEqual([-3, -1, 1, 3]);
  expect(new Set(names.map(id => at(next, id).position[2])).size).toBe(1);
});

test('côte à côte : ils se touchent sans se chevaucher', () => {
  let room = base();
  for (const x of [-2, -0.5, 1.4]) room = add(room, 'kit:chair', x, 0);
  const names = ids(room, 'chair');
  const next = withPlaces(room, tidy(room, names, 'pack').places);
  const xs = names.map(id => at(next, id).position[0]);
  expect(xs[1]! - xs[0]!).toBeCloseTo(at(next, names[0]!).size[0], 2);
  expect(tidy(next, names, 'pack').reason).toBeUndefined();
});

test('remplacer garde l’identifiant, les fils et les réglages', () => {
  let room = add(add(base(), 'kit:wall-button', 0, 0), 'lamp', 1, 0);
  const button = room.entities.find(entity => entity.mechanism?.type === 'timed-button')!;
  const lamp = room.entities.find(entity => entity.mechanism?.type === 'lamp')!;
  room = roomSchema.parse({ ...room, links: [{ from: button.id, to: lamp.id, input: 'in' }] });
  const values = replaceChoices(room, [at(room, button.id)]).map(choice => choice.value);
  expect(values).toContain('kit:button-round');
  expect(values).not.toContain('kit:clock');
  for (const value of ['kit:button-round', 'kit:toggle-switch']) {
    const { room: next, done } = withReplaced(room, [button.id], value);
    expect(done).toEqual([button.id]);
    expect(roomSchema.parse(next).links).toEqual(room.links);
    expect(at(next, button.id).position[1]).toBe(button.position[1]);
  }
});

test('remplacer une table : elle reste au sol et porte toujours ce qui est dessus', () => {
  let room = add(base(), 'kit:table', 0, 0);
  const table = at(room, ids(room, 'table')[0]!);
  const top = table.position[1] + table.size[1] / 2;
  room = add(room, 'module', 0, 0, { parent: table.id });
  const cell = ids(room, 'module')[0]!;
  room = { ...room, entities: room.entities.map(entity => (entity.id === cell ? { ...entity, position: [0, top + entity.size[1] / 2, 0] } : entity)) };
  const { room: next } = withReplaced(room, [table.id], 'kit:workbench');
  const bench = at(next, table.id);
  expect(bench.model).toBe('workbench');
  expect(bench.position[1] - bench.size[1] / 2).toBeCloseTo(0, 3);
  expect(at(next, cell).position[1] - at(next, cell).size[1] / 2).toBeCloseTo(bench.position[1] + bench.size[1] / 2, 2);
});

test('la liste des remplaçants ne cherche de place à aucun objet (docs/233 : la fenêtre s’ouvre tout de suite)', () => {
  let room = add(base(), 'kit:chair', 0, 0);
  room = add(room, 'kit:wall-button', 1, 0);
  // A place is looked for among the objects of the level: the list must never read them.
  const blind = { ...room, get entities(): Room['entities'] { throw new Error('la liste lit les objets du niveau'); } };
  for (const entity of room.entities.filter(item => /chair|button/.test(item.id))) {
    const choices = replaceChoices(blind, [entity]);
    expect(choices.length).toBeGreaterThan(5);
    // Every choice does take the place once clicked.
    for (const { value } of choices.slice(0, 40)) expect(withReplaced(room, [entity.id], value).done).toEqual([entity.id]);
  }
});
