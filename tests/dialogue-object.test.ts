import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { dialogueCue, dialoguesFrom, withDialogueFrom } from '../src/content/dialogue-object';
import { roomSchema } from '../src/content/room-migrations';

const fixture = () => roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/reactions.json', 'utf8')));

test('un objet choisi lance un nouveau dialogue : la réaction est écrite avec lui et la salle reste valide', () => {
  const room = fixture();
  const button = room.entities.find(entity => entity.id === 'hall-switch')!;
  expect(dialoguesFrom(room, button.id)).toEqual([]);
  const made = withDialogueFrom(room, button, 'bleu')!;
  expect(made.dialogue.who).toBe('bleu');
  expect(made.reaction.when).toEqual([dialogueCue(room, button)!.make()]);
  const read = roomSchema.parse(JSON.parse(JSON.stringify(made.room)));
  expect(dialoguesFrom(read, button.id).map(item => item.id)).toEqual([made.dialogue.id]);
  // Un second garde des noms libres.
  expect(withDialogueFrom(made.room, button, 'zia')!.reaction.id).not.toBe(made.reaction.id);
});

test('un mur ou un meuble ne lance rien', () => {
  const room = fixture();
  const plain = room.entities.find(entity => !entity.mechanism)!;
  expect(withDialogueFrom(room, plain, 'zia')).toBeUndefined();
});
