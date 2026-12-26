import { expect, test } from 'vitest';
import { linkedToNew } from '../src/content/link-next';
import { createPiece } from '../src/content/pieces';
import { roomSchema } from '../src/content/room-migrations';
import { readFileSync } from 'node:fs';

const room = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/reactions.json', 'utf8')));

test('l’objet demandé depuis une commande est relié ; une sortie devient verrouillée ; un objet sans entrée est laissé', () => {
  const exit = createPiece(room, 'exit', 0, 0);
  const made = linkedToNew(room, { ...room, entities: [...room.entities, exit] }, 'free-switch')!;
  expect(made.room.links.at(-1)).toEqual({ from: 'free-switch', to: exit.id, input: 'in' });
  expect(made.room.entities.at(-1)!.mechanism).toEqual({ type: 'exit', locked: true, walk: true });
  expect(roomSchema.safeParse(made.room).success).toBe(true);
  const plate = createPiece(room, 'plate', 0, 0);
  expect(linkedToNew(room, { ...room, entities: [...room.entities, plate] }, 'free-switch')).toBeUndefined();
  expect(linkedToNew(room, room, 'free-switch')).toBeUndefined();
});
