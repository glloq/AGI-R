// GROUPES-3 (docs/215, ADR 0287): a group of objects read by a condition, all of them or one.
import { expect, it } from 'vitest';
import { withoutEntities } from '../src/content/entity-uses';
import { gameLevel } from '../src/content/game-export';
import { groupCandidates, groupTerms } from '../src/content/group-words';
import { levelLogic } from '../src/content/level-logic';
import { levelMeans } from '../src/content/level-means';
import { copiedLogic, withCopiedLogic } from '../src/content/logic-copy';
import { complexeRoom } from '../src/content/maps/complexe';
import { groupUsers, namedInCondition, withGroup, withoutGroup, type ObjectTerm } from '../src/content/object-groups';
import { retargetReaction } from '../src/content/reaction-retarget';
import { conditionText, objectRoles } from '../src/content/reaction-words';
import type { Condition, Reaction, Step } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { direct, settle } from './complexe-kit';

const lever = (id: string, x: number) => ({ id, label: `Levier ${id.toUpperCase()}`, solid: false, color: '#ffffff', position: [x, 0.5, 0], size: [0.1, 0.2, 0.1], mechanism: { type: 'switch', initial: false } });
const both = { entity: 'a', also: ['b'], groupId: 'leviers', all: true, is: true };
const { all: _all, ...one } = both;
void _all;
const only = (...terms: object[]) => ({ mode: 'all', terms });
const raw = (reactions: object[]) => ({
  schemaVersion: complexeRoom().schemaVersion, id: 'conditions', title: 'Conditions', spawn: [0, 0, 3], links: [], objectGroups: [{ id: 'leviers', label: 'Leviers', members: ['a', 'b'] }],
  entities: [lever('a', 0), lever('b', 1), lever('c', 2), { id: 'sol', label: 'Sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [20, 0.2, 20] }],
  memories: ['x', 'y'].map(id => ({ id: `n-${id}`, label: id, kind: 'counter', min: 0, max: 99, initial: 0 })), reactions,
});
const room = (reactions: object[]): Room => roomSchema.parse(raw(reactions));
const add = (memory = 'n-x') => ({ do: 'add-memory', memory, value: 1 });
const reaction = (more: object) => ({ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 'c' }], do: [add()], ...more });
const firstTerm = (item: Room) => item.reactions![0]!.if!.terms[0] as ObjectTerm;

it('tous les objets, un des objets, et leurs contraires', () => {
  const played = room([]);
  const world = new World(room([reaction({ if: only(both) })]));
  const read = (term: object) => world.reactions!.condition(only(term) as Condition);
  const now = () => [read(both), read(one), read({ ...both, is: false }), read({ ...one, is: false })];
  expect(played.objectGroups).toHaveLength(1);
  settle(world, 0.1);
  expect(now()).toEqual([false, false, true, true]);
  world.force('a', true); settle(world, 0.1);
  expect(now()).toEqual([false, true, false, true]);
  world.force('c', true); settle(world, 0.1);
  expect(world.signalValue('n-x')).toBe(0);
  world.force('b', true); world.force('c', false); settle(world, 0.1);
  expect(now()).toEqual([true, true, false, false]);
  world.force('c', true); settle(world, 0.1);
  expect(world.signalValue('n-x')).toBe(1);
});

it('la phrase, les états proposés, les objets possibles', () => {
  const level = room([reaction({ if: only(both) })]);
  const text = (term: object) => conditionText(level, only(term) as Condition);
  expect(text(both)).toMatch(/^chacun des 2 objets de « Leviers » est /);
  expect(text(one)).toMatch(/^un des 2 objets de « Leviers » est /);
  const group = level.objectGroups![0]!;
  expect(groupTerms(level, group).map(choice => choice.value)).toEqual(['yes', 'no']);
  expect(groupTerms(level, group)[0]!.make()).toEqual(both);
  expect(groupCandidates(level, group).map(item => item.id)).toEqual(['c']);
  expect(objectRoles(level.reactions![0]!, 'b')).toContain('condition');
  expect(levelLogic(level).sections.find(section => section.system === 'reaction')!.lines[0]!.objects.has('b')).toBe(true);
});

it('changer, détacher, exporter : toutes les conditions suivent, imbriquées comprises', () => {
  const inner: Partial<Step>[] = [
    { do: 'if', if: only(both), then: [add()] } as never, { do: 'wait-until', until: only(both) } as never, { do: 'repeat', times: 2, until: only(both), steps: [add()] } as never,
    { do: 'choose', by: 'first', cases: [{ if: only({ is: true, group: only(both) }), steps: [add()] }] } as never];
  const level = room([reaction({ when: [{ on: 'becomes-true', if: only(both) }], if: only(both), do: inner })]);
  const group = level.objectGroups![0]!;
  expect(groupUsers(level, 'leviers')[0]!.terms).toHaveLength(6);
  const count = (item: unknown, text: string) => JSON.stringify(item).split(text).length - 1;
  const more = roomSchema.parse(withGroup(level, { ...group, members: ['a', 'b', 'c'] }));
  expect(count(more.reactions, '"also":["b","c"]')).toBe(6);
  const without = roomSchema.parse(withoutGroup(level, 'leviers'));
  expect([count(without.reactions, 'groupId'), count(without.reactions, '"also":["b"]')]).toEqual([0, 6]);
  expect(count(gameLevel(level).room.reactions, 'groupId')).toBe(0);
  const plain = room([reaction({ if: only({ entity: 'a', also: ['c'], is: true }) })]);
  const named = namedInCondition(plain.reactions![0]!, firstTerm(plain), { ...firstTerm(plain), groupId: 'neuf' });
  expect((named.if!.terms[0] as ObjectTerm).groupId).toBe('neuf');
});

it('supprimer, copier, viser d’autres objets', () => {
  const level = room([reaction({ if: only(both) })]);
  const cut = roomSchema.parse(withoutEntities(level, new Set(['a'])));
  expect(firstTerm(cut)).toMatchObject({ entity: 'b', groupId: 'leviers' });
  expect(firstTerm(cut).also).toBeUndefined();
  expect(withoutEntities(level, new Set(['a', 'b'])).reactions).toEqual([]);
  const twins = { ...level, entities: [...level.entities, ...['a', 'b', 'c'].map(id => ({ ...level.entities.find(item => item.id === id)!, id: `${id}-2` }))] };
  const copied = roomSchema.parse(withCopiedLogic(twins, copiedLogic(twins, twins, new Map(['a', 'b', 'c'].map(id => [id, `${id}-2`])))));
  const term = copied.reactions![1]!.if!.terms[0] as ObjectTerm;
  expect(term).toMatchObject({ entity: 'a-2', also: ['b-2'] });
  expect(copied.objectGroups!.find(item => item.id === term.groupId)!.members).toEqual(['a-2', 'b-2']);
  const made = retargetReaction(level, level.reactions![0] as Reaction, new Map([['b', 'c']]));
  if ('refusal' in made) throw new Error(made.refusal);
  expect(made.reaction.if!.terms[0]).toEqual({ entity: 'a', also: ['c'], all: true, is: true });
});

it('le schéma refuse une liste qui n’est pas celle du groupe, ou un objet nommé deux fois', () => {
  const ok = (term: object) => roomSchema.safeParse(raw([reaction({ if: only(term) })])).success;
  expect(ok(both)).toBe(true);
  expect(ok({ ...both, also: ['c'] })).toBe(false);
  expect(ok({ ...both, groupId: 'rien' })).toBe(false);
  expect(ok({ entity: 'a', also: ['a'], is: true })).toBe(false);
});

it('Complexe : refermer la première porte, puis la seconde', () => {
  const level = direct(), world = new World(level);
  const group = level.objectGroups!.find(item => groupUsers(level, item.id).some(user => user.terms.length))!;
  const said = () => world.announcements().map(item => item.message);
  for (const id of group.members) world.force(id, true);
  settle(world, 0.2);
  world.force(group.members[0]!, false); settle(world, 0.2);
  expect(said()).toContain('Une des deux portes se referme.');
  world.force(group.members[1]!, false); settle(world, 0.2);
  expect(said()).toContain('Les deux portes sont fermées.');
});

it('ce que R-01 peut faire : tous les objets à sa portée, ou un seul', () => {
  const level = room([]);
  const may = (term: object, ...ids: string[]) => {
    const means = levelMeans(level, { strict: true });
    for (const id of ids) means.touched.add(id);
    while (means.grow()) { /* until nothing changes */ }
    return means.conditionMay(only(term) as Condition);
  };
  expect([may(both), may(both, 'a'), may(both, 'a', 'b')]).toEqual([false, false, true]);
  expect([may(one), may(one, 'b')]).toEqual([false, true]);
});
