import { expect, test } from 'vitest';
import { convertible, exchangeToDialogue } from '../src/content/dialogue-convert';
import { nodeExits } from '../src/content/dialogues';
import { reactionsSchema } from '../src/content/reactions';
import ziaPart from '../src/content/maps/complexe/parties/50-zia';
import { direct } from './complexe-kit';

test('DG-4 : un échange qui ne fait que parler devient un dialogue ; sa suite qui ne fait que parler y entre', () => {
  // Complexe's ZIA part as written (before the part that converts it).
  const room = { ...direct(), dialogues: [], reactions: reactionsSchema.parse(ziaPart.reactions) };
  const made = exchangeToDialogue(room, 'zia-bonjour')!;
  expect(made.absorbed).toEqual(['zia-non']);
  expect(made.room.reactions?.find(item => item.id === 'zia-bonjour')?.do).toEqual([{ do: 'dialogue', dialogue: 'zia-bonjour' }]);
  expect(made.room.reactions?.some(item => item.id === 'zia-non')).toBe(false);
  // « zia-oui » counts in a memory: it stays in Automatiser, the answer still sends it.
  expect(made.room.reactions?.some(item => item.id === 'zia-oui')).toBe(true);
  const exits = nodeExits(made.dialogue.nodes);
  expect(exits.find(exit => exit.label === 'Oui')?.send).toBe('zia-oui');
  expect(made.dialogue.nodes.filter(node => node.kind === 'if')).toHaveLength(3);
  expect(made.dialogue.nodes.find(node => node.kind === 'say' && node.say === 'hello')).toMatchObject({ mood: 'happy' });
  // The network cut and the developer code change the level: not converted.
  expect(convertible(room.reactions.find(item => item.id === 'zia-coupure')!)).toBe(false);
  expect(exchangeToDialogue(room, 'zia-oui')).toBeUndefined();
});

test('Complexe DG-4 : l’accueil, le réseau de l’accueil et la photo de la salle rouge sont des dialogues', () => {
  const room = direct();
  const ids = (room.dialogues ?? []).map(item => item.id);
  expect(ids).toEqual(expect.arrayContaining(['zia-bonjour', 'zia-accueil', 'zia-rouge', 'chat-roux-caisse']));
  for (const id of ['zia-bonjour', 'zia-accueil', 'zia-rouge']) expect(room.reactions?.find(item => item.id === id)?.do).toEqual([{ do: 'dialogue', dialogue: id }]);
});
