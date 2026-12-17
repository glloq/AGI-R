import { expect, test } from 'vitest';
import { addNode, dialogueLayout, dialogueStarters, freeId, freeOut, linkOut, moveNode, newDialogue, nodeOuts, removeNode, replaceNode, sendOut, withDialogue, withoutDialogue } from '../src/content/dialogue-edit';
import { dialogueSchema, dialogueLinks } from '../src/content/dialogues';
import { direct } from './complexe-kit';

test('DG-2 : un nouveau dialogue est valide, ajouté au niveau, et ses nœuds s’ajoutent après une sortie', () => {
  const room = direct();
  const made = newDialogue(room, 'Le Chef râle', 'noir');
  expect(made).toMatchObject({ id: 'le-chef-rale', who: 'noir' });
  expect(dialogueSchema.safeParse(made).success).toBe(true);
  // After « message → fin »: the choice takes the place, and leads to « fin ».
  const added = addNode(made, 'choice', { node: 'message', key: 'next' })!;
  const message = added.dialogue.nodes.find(node => node.id === 'message')!;
  expect(nodeOuts(message)[0]!.next).toBe(added.id);
  const question = added.dialogue.nodes.find(node => node.id === added.id)!;
  expect(nodeOuts(question).map(out => [out.key, out.next])).toEqual([['choice.0', 'fin'], ['choice.1', undefined]]);
  expect(freeOut(question)?.key).toBe('choice.1');
  expect(dialogueSchema.safeParse(added.dialogue).success).toBe(true);
  // Placed beside, not over another node.
  const places = dialogueLayout(added.dialogue);
  expect(places.get(added.id)![0]).toBeGreaterThan(places.get('message')![0]);
  expect(addNode(made, 'start')).toBeUndefined();
  const next = withDialogue(room, added.dialogue)!;
  expect(next.dialogues?.map(item => item.id)).toContain('le-chef-rale');
});

test('DG-2 : relier, détacher, envoyer, déplacer, renommer, retirer', () => {
  const base = newDialogue({}, 'Test');
  const { dialogue, id } = addNode(base, 'typed', { node: 'message', key: 'next' })!;
  let d = linkOut(dialogue, id, 'other', 'fin');
  expect(d.nodes.find(node => node.id === id)).toMatchObject({ other: { next: 'fin' } });
  d = sendOut(d, id, 'out.0', 'dit-oui');
  d = sendOut(d, 'fin', 'next', 'fini');
  expect(dialogueLinks({ dialogues: [d] })[0]!.sends.map(item => item.message).sort()).toEqual(['dit-oui', 'fini']);
  d = linkOut(d, id, 'other', undefined);
  expect(d.nodes.find(node => node.id === id)).not.toHaveProperty('other');
  // A link to itself is refused (nowhere).
  expect(nodeOuts(linkOut(d, 'message', 'next', 'message').nodes[1]!)[0]!.next).toBeUndefined();
  d = moveNode(d, 'fin', [900.4, 12.6]);
  expect(d.nodes.find(node => node.id === 'fin')?.at).toEqual([900, 13]);
  // Renamed: what led to it follows.
  const node = d.nodes.find(item => item.id === id)!;
  d = replaceNode(d, id, { ...node, id: 'mot' });
  expect(nodeOuts(d.nodes.find(item => item.id === 'message')!)[0]!.next).toBe('mot');
  d = removeNode(d, 'mot');
  expect(nodeOuts(d.nodes.find(item => item.id === 'message')!)[0]!.next).toBeUndefined();
  expect(removeNode(d, 'depart')).toBe(d);
  expect(dialogueSchema.safeParse(d).success).toBe(true);
  expect(freeId('Été 2', ['ete-2'])).toBe('ete-2-2');
});

test('DG-2 : renommer un dialogue suit dans Automatiser ; le supprimer retire « Lancer le dialogue »', () => {
  const room = direct();
  const roux = room.dialogues!.find(item => item.id === 'chat-roux-caisse')!;
  const renamed = withDialogue(room, { ...roux, id: 'roux-caisse' }, roux.id)!;
  expect(dialogueStarters(renamed, 'roux-caisse').map(item => item.id)).toEqual(['ia-roux-oui']);
  const gone = withoutDialogue(renamed, 'roux-caisse');
  expect((gone.dialogues ?? []).map(item => item.id)).not.toContain('roux-caisse');
  expect(dialogueStarters(gone, 'roux-caisse')).toHaveLength(0);
  expect(gone.reactions?.find(item => item.id === 'ia-roux-oui')?.do).toEqual([{ do: 'wait', seconds: 4 }]);
  // Invalid: refused.
  expect(withDialogue(room, { ...roux, nodes: [] })).toBeUndefined();
});
