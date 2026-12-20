// ZUX-1 (docs/126) : dupliquer un nœud (ses sorties mènent aux mêmes suites), ranger le graphe.
import { expect, test } from 'vitest';
import { addNode, dialogueLayout, duplicateNode, moveNode, newDialogue, nodeOuts, tidyDialogue } from '../src/content/dialogue-edit';
import { dialogueSchema } from '../src/content/dialogues';

test('ZUX-1 : la copie d’un nœud a un nom libre, une place à côté et les mêmes suites', () => {
  const base = newDialogue({}, 'Test');
  const { dialogue, id } = addNode(base, 'choice', { node: 'message', key: 'next' })!;
  const made = duplicateNode(dialogue, id)!;
  expect(made.id).not.toBe(id);
  const copy = made.dialogue.nodes.find(node => node.id === made.id)!;
  const original = made.dialogue.nodes.find(node => node.id === id)!;
  expect(nodeOuts(copy).map(out => out.next)).toEqual(nodeOuts(original).map(out => out.next));
  // Nothing leads to the copy yet.
  expect(made.dialogue.nodes.some(node => nodeOuts(node).some(out => out.next === made.id))).toBe(false);
  const places = dialogueLayout(made.dialogue);
  expect(places.get(made.id)).not.toEqual(places.get(id));
  expect(dialogueSchema.safeParse(made.dialogue).success).toBe(true);
  // The start is never copied.
  expect(duplicateNode(dialogue, 'depart')).toBeUndefined();
  // Copying twice gives two names.
  const again = duplicateNode(made.dialogue, id)!;
  expect(again.id).not.toBe(made.id);
});

test('ZUX-1 : ranger remet chaque nœud à sa place par profondeur', () => {
  const base = newDialogue({}, 'Test');
  const moved = moveNode(base, 'message', [900, 700]);
  expect(dialogueLayout(moved).get('message')).toEqual([900, 700]);
  const tidy = tidyDialogue(moved);
  expect(tidy.nodes.some(node => node.at)).toBe(false);
  expect(dialogueLayout(tidy).get('message')).toEqual(dialogueLayout(base).get('message'));
  expect(dialogueSchema.safeParse(tidy).success).toBe(true);
});
