// GROUPES-1 (docs/215, ADR 0287): named groups of objects, commanded together by actions.
import { expect, it } from 'vitest';
import { withoutEntities } from '../src/content/entity-uses';
import { gameLevel } from '../src/content/game-export';
import { groupActions, groupCandidates, newGroup } from '../src/content/group-words';
import { copiedLogic, withCopiedLogic } from '../src/content/logic-copy';
import { givenTo, groupUsers, withGroup, withoutGroup, type GroupStep } from '../src/content/object-groups';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { complexeRoom } from '../src/content/maps/complexe';
import { PROGRAMME } from './fixtures/maps/complexe-valides-accueil/99-programme';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { retargetReaction } from '../src/content/reaction-retarget';
import { stepText } from '../src/content/reaction-words';
import { commandedObjects, walkSteps, type Step } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const lamp = (id: string, x: number) => ({ id, label: `Lampe ${id.toUpperCase()}`, solid: false, color: '#ffffff', position: [x, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
const order = (value: boolean): GroupStep => ({ do: 'set', entity: 'a', input: 'in', value, also: ['b'], groupId: 'hall' });
const room = (): Room => roomSchema.parse(structuredClone(base()));
/** A plain room of the maps, with three lamps, a plate and a group of the first two. */
function base() {
  return {
    schemaVersion: complexeRoom().schemaVersion, id: 'groupes', title: 'Groupes', spawn: [0, 0, 3], links: [], objectGroups: [{ id: 'hall', label: 'Lampes du hall', members: ['a', 'b'] }],
    entities: [lamp('a', 0), lamp('b', 1), lamp('c', 2), { id: 'sol', label: 'Sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [20, 0.2, 20] }],
    reactions: [
      { id: 'debut', label: 'Allumer tout', when: [{ on: 'level-starts' }], do: [{ do: 'repeat', times: 2, steps: [order(true)] }] },
      { id: 'fin', label: 'Éteindre tout', when: [{ on: 'message', message: 'fin' }], do: [order(false)] },
    ],
  };
}
const targets = (value: Room) => value.reactions!.flatMap(reaction => [...walkSteps(reaction.do)].map(({ step }) => commandedObjects(step)).filter(ids => ids.length));
const marks = (value: Room) => value.reactions!.flatMap(reaction => [...walkSteps(reaction.do)].flatMap(({ step }) => ('groupId' in step && step.groupId ? [step.groupId] : [])));

it('changer le groupe change toutes ses actions, imbriquées comprises ; le moteur les joue', () => {
  const first = room();
  const wider = roomSchema.parse(withGroup(first, { id: 'hall', label: 'Hall', members: ['a', 'b', 'c'] }));
  expect(targets(wider)).toEqual([['a', 'b', 'c'], ['a', 'b', 'c']]);
  expect(groupUsers(wider, 'hall').map(user => user.reaction.id)).toEqual(['debut', 'fin']);
  const world = new World(wider);
  for (let tick = 0; tick < 10; tick++) world.step(0, 0, 1 / 30);
  expect(['a', 'b', 'c'].map(id => world.active(id))).toEqual([true, true, true]);
});
it('la phrase nomme le groupe ; il propose les ordres communs et les objets qui les comprennent', () => {
  const value = room();
  expect(stepText(value, order(true) as Step)).toBe('Allumer « Lampes du hall » (2 objets)');
  expect(stepText(value, order(false) as Step)).toBe('Éteindre « Lampes du hall » (2 objets)');
  expect(groupActions(value, value.objectGroups![0]!).map(choice => choice.value)).toContain('on:in');
  expect(groupCandidates(value, value.objectGroups![0]!).map(item => item.id)).toEqual(['c']);
  expect(newGroup(value, ['c'], 'Lampes du hall')).toMatchObject({ members: ['c'], label: expect.not.stringMatching(/^Lampes du hall$/) });
});
it('supprimer un objet le retire du groupe, supprimer le groupe garde les objets des actions', () => {
  const value = room();
  const less = roomSchema.parse(withoutEntities(value, new Set(['a'])));
  expect(less.objectGroups).toEqual([{ id: 'hall', label: 'Lampes du hall', members: ['b'] }]);
  expect(targets(less)).toEqual([['b'], ['b']]);
  expect(withoutEntities(value, new Set(['a', 'b'])).objectGroups).toBeUndefined();
  const none = roomSchema.parse(withoutGroup(value, 'hall'));
  expect([none.objectGroups, marks(none)]).toEqual([undefined, []]);
  expect(targets(none)).toEqual([['a', 'b'], ['a', 'b']]);
});
it('une action qui ne correspond plus à son groupe est refusée, avec le nom du groupe', () => {
  const value = room();
  const bad = { ...value, reactions: [{ ...value.reactions![1]!, do: [givenTo(order(true), ['a', 'c'], 'hall')] }] };
  expect(roomSchema.safeParse(bad).error?.issues.map(item => item.message).join()).toContain('Lampes du hall');
  expect(roomSchema.safeParse({ ...value, objectGroups: [] }).success).toBe(false);
});
it('copier pour un autre objet détache du groupe ; coller des objets copie leur groupe', () => {
  const value = room();
  const made = retargetReaction(value, value.reactions![1]!, new Map([['b', 'c']]));
  expect('reaction' in made && made.reaction.do).toEqual([{ do: 'set', entity: 'a', input: 'in', value: false, also: ['c'] }]);
  const ids = new Map([['a', 'a-2'], ['b', 'b-2']]);
  const wide = { ...value, entities: [...value.entities, ...['a', 'b'].map(id => ({ ...value.entities.find(item => item.id === id)!, id: `${id}-2` }))] };
  const pasted = roomSchema.parse(withCopiedLogic(wide, copiedLogic(value, wide, ids)));
  expect(pasted.objectGroups!.map(group => group.members)).toEqual([['a', 'b'], ['a-2', 'b-2']]);
  expect(marks(pasted).slice(2)).toEqual([pasted.objectGroups![1]!.id, pasted.objectGroups![1]!.id]);
});
it('le jeu exporté ne garde pas les groupes ; Complexe et le niveau 2 en montrent', () => {
  const played = gameLevel(room()).room;
  expect([played.objectGroups, marks(played as Room)]).toEqual([undefined, []]);
  expect(complexeRoom().objectGroups).toEqual([{ id: 'boutons-portes', label: 'Boutons des portes', members: ['bouton-rouge', 'bouton-sombre'] }]);
  expect(complexeAccueilRoom().objectGroups).toContainEqual({ id: 'programme-voyants', label: 'Voyants du programme', members: [...PROGRAMME.lamps] });
  expect(niveau2Room().objectGroups!.map(group => group.members.length)).toEqual([5, 9]);
});
