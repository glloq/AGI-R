// ZIA-CHERCHE-1 (docs/226) : chercher un nœud par un mot, déplacer et retirer plusieurs nœuds.
import { expect, test } from 'vitest';
import { findNodes } from '../src/apps/terminal-editor/dialogue-search';
import { dialogueLayout, moveNodes, nodeOuts, removeNodes } from '../src/content/dialogue-edit';
import { DIALOGUE_EDGE, dialogueSchema, type Dialogue } from '../src/content/dialogues';
import type { Room } from '../src/content/room';

const dialogue: Dialogue = { id: 'essai', label: 'Essai', nodes: [
  { kind: 'start', id: 'depart', next: 'un' },
  { kind: 'say', id: 'un', channel: 'notify', text: 'La clé est près de l’Écluse.', next: 'demande' },
  { kind: 'choice', id: 'demande', text: 'Tu y vas ?', choices: [{ label: 'Bien sûr', next: 'deux' }, { label: 'Non', send: 'refus-ecluse', next: 'fin' }] },
  { kind: 'typed', id: 'deux', text: 'Le code ?', outs: [{ label: 'juste', words: ['éléphant'], next: 'fin' }] },
  { kind: 'end', id: 'fin' }] };
const room = { dialogues: [dialogue] } as unknown as Room;

test('le mot se cherche sans accents ni majuscules, dans tout ce que porte le nœud', () => {
  expect(findNodes(room, dialogue, 'ECLUSE')).toEqual(['un', 'demande']);
  expect(findNodes(room, dialogue, 'clé éclu')).toEqual(['un']);
  expect(findNodes(room, dialogue, 'bien')).toEqual(['demande']);
  expect(findNodes(room, dialogue, 'elephant')).toEqual(['deux']);
  // The start of a word, not its middle.
  expect(findNodes(room, dialogue, 'lephant')).toEqual([]);
  expect(findNodes(room, dialogue, '  ')).toEqual([]);
});

test('plusieurs nœuds se déplacent du même pas et le bloc garde sa forme au bord', () => {
  const places = dialogueLayout(dialogue);
  const block = new Map(['un', 'demande'].map(id => [id, places.get(id)!] as const));
  const at = (of: Dialogue, id: string) => of.nodes.find(node => node.id === id)!.at;
  const moved = moveNodes(dialogue, block, [40, -25]);
  for (const [id, [x, y]] of block) expect(at(moved, id)).toEqual([x + 40, y - 25]);
  expect(at(moved, 'deux')).toBeUndefined();
  const far = moveNodes(dialogue, block, [99_999, 0]);
  expect(at(far, 'demande')![0]).toBe(DIALOGUE_EDGE);
  expect(at(far, 'demande')![0] - at(far, 'un')![0]).toBe(places.get('demande')![0] - places.get('un')![0]);
  expect(dialogueSchema.safeParse(far).success).toBe(true);
});

test('plusieurs nœuds se retirent ensemble, jamais le départ ; leurs flèches partent avec eux', () => {
  const left = removeNodes(dialogue, ['depart', 'un', 'deux']);
  expect(left.nodes.map(node => node.id)).toEqual(['depart', 'demande', 'fin']);
  expect(left.nodes.flatMap(node => nodeOuts(node).map(out => out.next))).toEqual([undefined, undefined, 'fin']);
  expect(dialogueSchema.safeParse(left).success).toBe(true);
});
