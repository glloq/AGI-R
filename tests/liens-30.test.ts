// LIENS-29, 30 (docs/140) : tout ce qui décide se voit dans Orchestrer ; ce qui lance un dialogue se choisit dans ZIA.
import { expect, test } from 'vitest';
import { commandFrom } from '../src/content/command-from';
import { addNode, newDialogue, nextOut, tailOut, withDialogue } from '../src/content/dialogue-edit';
import { launchCues, wiredTargets, withLaunch } from '../src/content/dialogue-object';
import { floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { levelLogic } from '../src/content/level-logic';
import { createPiece } from '../src/content/pieces';
import { termText, triggerText } from '../src/content/reaction-words';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

function scene() {
  let room: Room = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
  const add = (kind: string, x: number) => {
    const made = createPiece(room, kind as never, x, 1);
    room = { ...room, entities: [...room.entities, made] };
    return made.id;
  };
  const ids = { one: add('lever', -1), two: add('lever', 1), lamp: add('lamp', 0), free: add('lamp', 2) };
  return { room, ...ids };
}
const linked = (result: ReturnType<typeof commandFrom>) => {
  if ('refusal' in result) throw new Error(result.refusal);
  return result.room;
};

test('le début du niveau et les objets qui parlent lancent un dialogue', () => {
  const { room: level, one } = scene();
  const room = withDialogue(level, newDialogue(level, 'Accueil', 'zia'))!;
  const dialogue = room.dialogues!.at(-1)!;
  const cues = launchCues(room);
  expect(cues[0]!.label).toBe('Le niveau');
  expect(cues.length).toBeGreaterThan(1);
  const lever = cues.flatMap(group => group.cues).find(cue => cue.value.startsWith(`${one}/`))!;
  const start = withLaunch(room, dialogue.id, 'level-starts')!;
  const both = withLaunch(start.room, dialogue.id, lever.value)!;
  const read = roomSchema.parse(JSON.parse(JSON.stringify(both.room)));
  expect(read.reactions).toHaveLength(2);
  expect(triggerText(read, both.reaction.when[0]!)).toContain(read.entities.find(item => item.id === one)!.label);
  expect(both.reaction.do).toEqual([{ do: 'dialogue', dialogue: dialogue.id }]);
  expect(withLaunch(room, dialogue.id, 'inconnu')).toBeUndefined();
});

test('un objet déjà commandé par un fil est nommé, un objet libre ne l’est pas', () => {
  const { room, one, lamp } = scene();
  expect(wiredTargets(room)).toEqual([]);
  expect(wiredTargets(linked(commandFrom(room, one, lamp, 'in', { value: 3 }))).map(item => item.id)).toEqual([lamp]);
});

test('deux leviers derrière un « et » sont tous deux dans la ligne de l’objet commandé', () => {
  const { room, one, two, lamp } = scene();
  const both = linked(commandFrom(linked(commandFrom(room, one, lamp, 'in', { value: 3 })), two, lamp, 'in', { value: 2, join: 'and' }));
  const line = levelLogic(both).sections.flatMap(section => section.lines).find(item => item.system === 'rule' && item.objects.get(lamp)?.has('commands'))!;
  expect([one, two].map(id => line.objects.get(id)?.has('listens'))).toEqual([true, true]);
});

test('un levier se lit par ses crans, une mémoire ou une somme par sa valeur', () => {
  const { room, one, lamp } = scene();
  const line = levelLogic(linked(commandFrom(room, one, lamp, 'in', { value: 3 }))).sections.flatMap(section => section.lines).find(item => item.system === 'rule')!;
  expect(line.detail).toContain('est au cran 3');
  expect(triggerText(room, { on: 'reaches', entity: one, compare: 'equal', value: 2 })).toContain('arrive au cran 2');
  expect(termText(room, { entity: one, compare: 'at-least', value: 2 })).toContain('est au moins au cran 2');
});

test('le nœud ajouté après une question suit « Oui », et la fin passe derrière lui', () => {
  const start = newDialogue(floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R'), 'Question');
  const asked = addNode(start, 'choice', tailOut(start)!)!;
  const question = asked.dialogue.nodes.find(node => node.id === asked.id)!;
  const out = nextOut(asked.dialogue, question);
  expect(out?.label).toBe('Oui');
  const made = addNode(asked.dialogue, 'say', { node: question.id, key: out!.key })!;
  expect(made.dialogue.nodes.find(node => node.id === made.id)).toMatchObject({ next: 'fin' });
  // Oui is taken: the next one follows « Non ».
  expect(nextOut(made.dialogue, made.dialogue.nodes.find(node => node.id === asked.id)!)?.label).toBe('Non');
});
