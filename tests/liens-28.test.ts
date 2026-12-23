// LIENS-28 (docs/140) : un levier commande à un cran, et ce qui est déjà commandé prend une seconde condition.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { commandFrom, freeTargets, sharedTargets, shownWires, stepsOf } from '../src/content/command-from';
import { linkedToNew } from '../src/content/link-next';
import { createPiece } from '../src/content/pieces';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const base = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/reactions.json', 'utf8')));
function scene() {
  let room: Room = { ...base, entities: [...base.entities] };
  const add = (kind: string) => {
    const made = createPiece(room, kind as never, 0, 0);
    room = { ...room, entities: [...room.entities, made] };
    return made.id;
  };
  const ids = { one: add('lever'), two: add('lever'), lamp: add('lamp') };
  return { room, ...ids };
}
const made = (result: ReturnType<typeof commandFrom>) => {
  if ('refusal' in result) throw new Error(result.refusal);
  return roomSchema.parse(result.room);
};

test('un levier allume un voyant à son dernier cran, puis un second levier s’y ajoute : les deux', () => {
  const { room, one, two, lamp } = scene();
  expect(stepsOf(room.entities.find(item => item.id === one)!)).toEqual(['cran 1', 'cran 2', 'cran 3']);
  expect(freeTargets(room, one).map(item => item.value)).toContain(`${lamp}/in`);
  const first = made(commandFrom(room, one, lamp, 'in', { value: 3 }));
  expect(freeTargets(first, two).map(item => item.value)).not.toContain(`${lamp}/in`);
  expect(sharedTargets(first, two)).toContainEqual(expect.objectContaining({ entity: lamp, input: 'in' }));
  expect('refusal' in commandFrom(first, one, lamp, 'in', { value: 3, join: 'and' })).toBe(true);
  const both = made(commandFrom(first, two, lamp, 'in', { value: 2, join: 'and' }));
  const world = new World({ ...both, entities: both.entities.map(item => item.id === one || item.id === two ? { ...item, position: [both.spawn[0], 0.3, both.spawn[2] - 0.35] } : item) } as Room);
  const lit = () => { for (let i = 0; i < 4; i++) world.step(0, 0, 1 / 30); return world.active(lamp); };
  expect(lit()).toBe(false);
  expect(world.apply({ type: 'set-step', entity: one, index: 2 })).toBe(true);
  expect(lit()).toBe(false);
  expect(world.apply({ type: 'set-step', entity: two, index: 1 })).toBe(true);
  expect(lit()).toBe(true);
  expect(world.apply({ type: 'set-step', entity: two, index: 2 })).toBe(true);
  expect(lit()).toBe(false);
});

test('le même cran sert deux fois avec un seul comparateur ; « + Voyant » depuis un levier prend son cran', () => {
  const { room, one, lamp } = scene();
  const first = made(commandFrom(room, one, lamp, 'in', { value: 3 }));
  const next = createPiece(first, 'lamp', 1, 1);
  const linked = linkedToNew(first, { ...first, entities: [...first.entities, next] }, one, 3)!;
  expect(roomSchema.safeParse(linked.room).success).toBe(true);
  expect(linked.room.entities.filter(item => item.mechanism?.type === 'compare').length - room.entities.filter(item => item.mechanism?.type === 'compare').length).toBe(1);
});

test('le fil dessiné traverse les blocs en coulisses cachés, jamais un objet que l’auteur a caché', () => {
  const { room, one, two, lamp } = scene();
  const both = made(commandFrom(made(commandFrom(room, one, lamp, 'in', { value: 3 })), two, lamp, 'in', { value: 2, join: 'or' }));
  const backstage = new Set(both.entities.filter(item => item.backstage).map(item => item.id));
  const wires = shownWires(both, id => backstage.has(id));
  expect(wires).toContainEqual([one, lamp]);
  expect(wires).toContainEqual([two, lamp]);
  expect(shownWires(both, id => backstage.has(id) || id === lamp).flat()).not.toContain(lamp);
  expect(shownWires(both, () => false).length).toBe(both.links.length);
});
