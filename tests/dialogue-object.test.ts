import { describe, expect, it, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { addNode, newDialogue, tailOut } from '../src/content/dialogue-edit';
import { answerActions, dialogueCue, dialoguesFrom, withAnswerAction, withDialogueFrom } from '../src/content/dialogue-object';
import { dialogueLinks } from '../src/content/dialogues';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import type { Room } from '../src/content/room';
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

describe('LIENS-9 : une réponse qui agit dans le niveau', () => {
  const level = () => {
    const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
    const lamp = createPiece(base, 'lamp', 1, 1);
    const made = newDialogue(base, 'Question');
    const tail = tailOut(made)!;
    const asked = addNode(made, 'choice', tail)!;
    return { lamp: lamp.id, question: asked.id, room: { ...base, entities: [...base.entities, lamp], dialogues: [asked.dialogue] } as Room };
  };
  it('ajoute à la fin de la conversation, avant « fin »', () => {
    const { room, question } = level();
    const [dialogue] = room.dialogues!;
    expect(dialogue!.nodes.find(node => node.kind === 'say')).toMatchObject({ next: question });
    // « Oui » took the place of the message towards the end; the next node goes after it.
    expect(tailOut(dialogue!)).toMatchObject({ node: question });
  });
  it('écrit le message et la réaction, et garde le message pour une deuxième action', () => {
    const { room, question, lamp } = level();
    const action = `${lamp}/on:in`;
    expect(answerActions(room).flatMap(item => item.actions.map(one => one.value))).toContain(action);
    const once = withAnswerAction(room, room.dialogues![0]!.id, question, 'choice.0', action)!;
    const sent = dialogueLinks(once.room as never)[0]!.sends;
    expect(sent).toHaveLength(1);
    expect(once.reaction).toMatchObject({ when: [{ on: 'message', message: sent[0]!.message }], do: [{ do: 'set', entity: lamp, value: true }] });
    expect(roomSchema.safeParse(once.room).success).toBe(true);
    const twice = withAnswerAction(once.room, room.dialogues![0]!.id, question, 'choice.0', `${lamp}/off:in`)!;
    expect(twice.reaction.when).toEqual(once.reaction.when);
    const other = withAnswerAction(once.room, room.dialogues![0]!.id, question, 'choice.1', action)!;
    expect(other.reaction.when).not.toEqual(once.reaction.when);
  });
});
