// GROUPES-2 (docs/215, ADR 0287): several objects start a reaction, any of them or all together.
import { expect, it } from 'vitest';
import { withoutEntities } from '../src/content/entity-uses';
import { gameLevel } from '../src/content/game-export';
import { groupCandidates, groupTriggers } from '../src/content/group-words';
import { levelLogic } from '../src/content/level-logic';
import { copiedLogic, withCopiedLogic } from '../src/content/logic-copy';
import { complexeRoom } from '../src/content/maps/complexe';
import { groupUsers, withGroup, withoutGroup } from '../src/content/object-groups';
import { reactionWires } from '../src/content/plan-wiring';
import { retargetReaction } from '../src/content/reaction-retarget';
import { objectRoles, reactionWarnings, triggerText } from '../src/content/reaction-words';
import type { Trigger } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { direct, settle } from './complexe-kit';

const lever = (id: string, x: number) => ({ id, label: `Levier ${id.toUpperCase()}`, solid: false, color: '#ffffff', position: [x, 0.5, 0], size: [0.1, 0.2, 0.1], mechanism: { type: 'switch', initial: false } });
const all = (on: Trigger['on'], more: object = {}) => ({ on, entity: 'a', also: ['b'], groupId: 'leviers', all: true, ...more });
const one = (on: Trigger['on'], more: object = {}) => ({ on, entity: 'a', also: ['b'], groupId: 'leviers', ...more });
/** Each trigger counts in a memory of its own. */
function room(triggers: Record<string, object>): Room {
  return roomSchema.parse({
    schemaVersion: complexeRoom().schemaVersion, id: 'declencheurs', title: 'Déclencheurs', spawn: [0, 0, 3], links: [], objectGroups: [{ id: 'leviers', label: 'Leviers', members: ['a', 'b'] }],
    entities: [lever('a', 0), lever('b', 1), lever('c', 2), { id: 'sol', label: 'Sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [20, 0.2, 20] }],
    memories: Object.keys(triggers).map(id => ({ id: `n-${id}`, label: id, kind: 'counter', min: 0, max: 99, initial: 0 })),
    reactions: Object.entries(triggers).map(([id, trigger]) => ({ id, label: id, when: [trigger], do: [{ do: 'add-memory', memory: `n-${id}`, value: 1 }] })),
  });
}
const step = (world: World, seconds = 0.1) => settle(world, seconds);
const counts = (world: World, ...ids: string[]) => ids.map(id => world.signalValue(`n-${id}`));

it('« un des objets » part à chaque objet, « tous les objets » à l’instant du dernier', () => {
  const world = new World(room({ un: one('turns-on'), tous: all('turns-on'), 'un-off': one('turns-off'), 'tous-off': all('turns-off') }));
  const now = () => counts(world, 'un', 'tous', 'un-off', 'tous-off');
  step(world);
  expect(now()).toEqual([0, 0, 0, 0]);
  world.force('a', true); step(world);
  expect(now()).toEqual([1, 0, 0, 0]);
  world.force('b', true); step(world);
  expect(now()).toEqual([2, 1, 0, 0]);
  world.force('a', false); step(world);
  expect(now()).toEqual([2, 1, 1, 0]);
  // Back in the state: all of them are there again.
  world.force('a', true); step(world);
  expect(now()).toEqual([3, 2, 1, 0]);
  world.force('a', false); step(world);
  world.force('b', false); step(world);
  expect(now()).toEqual([3, 2, 3, 1]);
});
it('« depuis N s » : chaque objet a son temps, ou tous ensemble', () => {
  const world = new World(room({ un: one('held', { seconds: 1 }), tous: all('held', { seconds: 1 }) }));
  world.force('a', true); step(world, 0.7);
  world.force('b', true); step(world, 0.5);
  expect(counts(world, 'un', 'tous')).toEqual([1, 0]);
  step(world, 0.7);
  expect(counts(world, 'un', 'tous')).toEqual([2, 1]);
});
it('la phrase dit un ou tous ; les évènements proposés sont ceux que tous connaissent', () => {
  const value = room({ un: one('turns-on'), tous: all('turns-on') });
  const [first, second] = value.reactions!.map(reaction => triggerText(value, reaction.when[0]!));
  expect(first).toMatch(/^un des 2 objets de « Leviers » /);
  expect(second).toMatch(/^chacun des 2 objets de « Leviers » est /);
  expect(triggerText(value, { on: 'changes', entity: 'a', also: ['b', 'c'] })).toBe('un des objets « Levier A », « Levier B » et « Levier C » change');
  const group = value.objectGroups![0]!;
  expect(groupTriggers(value, group).map(choice => choice.value)).toEqual(['activated', 'turns-on', 'turns-off', 'held']);
  expect(groupTriggers(value, group)[1]!.make()).toEqual(one('turns-on'));
  // The floor knows nothing of it.
  expect(groupCandidates(value, group).map(item => item.id)).toEqual(['c']);
  expect(reactionWarnings(value).filter(item => item.reaction)).toEqual([]);
});
it('le groupe changé, supprimé ou privé d’un objet : ses déclencheurs suivent', () => {
  const value = room({ tous: all('turns-on') });
  const awaited = (next: Room) => next.reactions!.map(reaction => reaction.when[0]);
  const wider = roomSchema.parse(withGroup(value, { id: 'leviers', label: 'Leviers', members: ['a', 'b', 'c'] }));
  expect(awaited(wider)).toEqual([all('turns-on', { also: ['b', 'c'] })]);
  expect(groupUsers(wider, 'leviers')).toHaveLength(1);
  expect(awaited(roomSchema.parse(withoutGroup(value, 'leviers')))).toEqual([{ on: 'turns-on', entity: 'a', also: ['b'], all: true }]);
  expect(awaited(roomSchema.parse(withoutEntities(value, new Set(['a']))))).toEqual([{ on: 'turns-on', entity: 'b', groupId: 'leviers', all: true }]);
  expect(withoutEntities(value, new Set(['a', 'b'])).reactions).toEqual([]);
  expect(gameLevel(value).room.reactions![0]!.when[0]).toEqual({ on: 'turns-on', entity: 'a', also: ['b'], all: true });
});
it('copier, remplacer, dessiner les liens : chaque objet du déclencheur compte', () => {
  const value = room({ tous: all('turns-on') });
  const reaction = value.reactions![0]!;
  const made = retargetReaction(value, reaction, new Map([['b', 'c']]));
  expect('reaction' in made && made.reaction.when).toEqual([{ on: 'turns-on', entity: 'a', also: ['c'], all: true }]);
  const wide = { ...value, entities: [...value.entities, ...['a', 'b'].map(id => ({ ...value.entities.find(item => item.id === id)!, id: `${id}-2` }))] };
  const pasted = roomSchema.parse(withCopiedLogic(wide, copiedLogic(value, wide, new Map([['a', 'a-2'], ['b', 'b-2']]))));
  expect(pasted.reactions![1]!.when[0]).toMatchObject({ entity: 'a-2', also: ['b-2'], all: true, groupId: pasted.objectGroups![1]!.id });
  expect(reactionWires(reaction).from).toEqual(['a', 'b']);
  expect(objectRoles(reaction, 'b').has('trigger')).toBe(true);
  const line = levelLogic(value).sections.flatMap(section => section.lines).find(item => item.system === 'reaction')!;
  expect([...line.objects.get('b') ?? []]).toContain('listens');
});
it('un déclencheur qui ne suit pas son groupe, ou nomme deux fois un objet, est refusé', () => {
  const value = room({ tous: all('turns-on') });
  const issues = (when: object) => roomSchema.safeParse({ ...value, reactions: [{ ...value.reactions![0]!, when: [when] }] }).error?.issues.map(item => item.message).join() ?? '';
  expect(issues(all('turns-on', { also: ['c'] }))).toContain('« Leviers »');
  expect(issues({ on: 'turns-on', entity: 'a', also: ['a'] })).toContain('deux fois');
  expect(issues({ on: 'turns-on', entity: 'a', also: ['sol'] })).toContain('« Sol » ne donne aucun signal');
  expect(roomSchema.safeParse({ ...value, reactions: [{ ...value.reactions![0]!, when: [{ on: 'activated', entity: 'a', also: ['b'], all: true }] }] }).success).toBe(false);
});
it('Complexe : les deux boutons des portes, puis l’un d’eux', () => {
  const world = new World(direct());
  const said = () => (world.snapshot() as { sayings?: { text: string }[] }).sayings?.map(item => item.text) ?? [];
  settle(world, 0.5);
  world.force('bouton-sombre', true); settle(world, 0.3);
  expect(said()).not.toContain('Les deux portes sont ouvertes.');
  world.force('bouton-rouge', true); settle(world, 0.3);
  expect(said()).toContain('Les deux portes sont ouvertes.');
  expect(said()).not.toContain('Une des deux portes se referme.');
  world.force('bouton-rouge', false); settle(world, 0.3);
  expect(said()).toContain('Une des deux portes se referme.');
});
