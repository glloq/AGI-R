// BLOCS-1 (docs/216, ADR 0288): blocks written once, played with what each call gives them.
import { expect, it } from 'vitest';
import { newParam, paramChoices, paramSources } from '../src/content/block-words';
import { entityUses, withoutEntities } from '../src/content/entity-uses';
import { gameLevel } from '../src/content/game-export';
import { copiedLogic, withCopiedLogic } from '../src/content/logic-copy';
import { complexeRoom } from '../src/content/maps/complexe';
import { playedReactions, settledCalls, withDefault, withoutParam } from '../src/content/reaction-blocks';
import { retargetReaction } from '../src/content/reaction-retarget';
import { reactionWarnings, stepText } from '../src/content/reaction-words';
import type { CallArg, Reaction, Step } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const lamp = (id: string, x: number) => ({ id, label: `Lampe ${id.toUpperCase()}`, solid: false, color: '#ffffff', position: [x, 1, 0], size: [0.1, 0.1, 0.1], mechanism: { type: 'lamp' } });
const call = (given?: CallArg[], reaction = 'eclair') => ({ do: 'call', reaction, wait: true, ...(given ? { with: given } : {}) });
const counter = (id: string) => ({ id, label: `Compteur ${id}`, kind: 'counter', min: 0, max: 9, initial: 0 });
/** The block: lights a lamp, waits, says how often, puts the lamp out. Written with lamp A and memory « un ». */
const block = {
  id: 'eclair', label: 'Bloc : un éclair', when: [],
  params: [{ id: 'lampe', label: 'Lampe', entity: 'a' }, { id: 'compte', label: 'Compte', memory: 'un' }, { id: 'duree', label: 'Durée', value: 0.2 }],
  do: [
    { do: 'set', entity: 'a', input: 'in', value: true },
    { do: 'add-memory', memory: 'un', value: 1 },
    { do: 'say', text: 'Éclair {un}', seconds: 2 },
    { do: 'wait', seconds: 1, from: { param: 'duree' } },
    { do: 'if', if: { mode: 'all', terms: [{ entity: 'a', is: true }] }, then: [{ do: 'set', entity: 'a', input: 'in', value: false }] },
  ],
};
const toB: CallArg[] = [{ param: 'lampe', entity: 'b' }, { param: 'compte', memory: 'deux' }, { param: 'duree', value: 0.6 }];
const room = (calls: unknown[] = [call(), call(toB)], more: unknown[] = []): Room => roomSchema.parse(structuredClone({
  schemaVersion: complexeRoom().schemaVersion, id: 'blocs', title: 'Blocs', spawn: [0, 0, 3], links: [], memories: [counter('un'), counter('deux'), { id: 'cle', label: 'Clé', kind: 'flag', initial: false }],
  entities: [lamp('a', 0), lamp('b', 1), lamp('c', 2), { id: 'sol', label: 'Sol', solid: true, color: '#333333', position: [0, -0.1, 0], size: [20, 0.2, 20] }],
  reactions: [{ id: 'debut', label: 'Début', when: [{ on: 'level-starts' }], do: calls }, block, ...more],
}));
const refused = (calls: unknown[], more?: unknown[]) => { try { room(calls, more); return ''; } catch (error) { return String((error as { message: string }).message); } };
const own = (value: Room) => value.reactions!.find(item => item.id === 'eclair')!;

it('chaque appel joue le bloc avec ce qu’il donne : objet, mémoire, texte et nombre', () => {
  const world = new World(room());
  const seen: string[] = [];
  for (let tick = 0; tick < 60; tick++) {
    world.step(0, 0, 1 / 30);
    const now = ['a', 'b', 'c'].filter(id => world.active(id)).join('');
    if (now !== seen.at(-1)?.[0]) seen.push(now ? `${now}1` : ''); else if (now) seen[seen.length - 1] = `${now}${Number(seen.at(-1)!.slice(1)) + 1}`;
    expect(world.reactions!.running).not.toContain('eclair~1');
  }
  const lit = seen.filter(Boolean);
  expect(lit.map(item => item[0])).toEqual(['a', 'b']);
  // 0.2 s against 0.6 s.
  expect(Number(lit[1]!.slice(1))).toBeGreaterThan(2 * Number(lit[0]!.slice(1)));
  expect([world.signalValue('un'), world.signalValue('deux')]).toEqual([1, 1]);
});
it('une copie par appel différent ; sans paramètre, la même liste', () => {
  const played = playedReactions(room([call(), call(toB), call(toB), call([{ param: 'duree', value: 0.2 }])]).reactions!);
  expect(played.copies).toHaveLength(1);
  expect(played.copies[0]!.reaction.do[2]).toMatchObject({ text: 'Éclair {deux}' });
  const plain = [room().reactions![0]!];
  expect(playedReactions(plain).reactions).toBe(plain);
  // A block that gives its own number on to another one.
  const outer = { id: 'double', label: 'Double', when: [], params: [{ id: 'temps', label: 'Temps', value: 1 }], do: [call([{ param: 'duree', value: { param: 'temps' } as never }])] };
  const nested = playedReactions(room([call([{ param: 'temps', value: 3 }], 'double')], [outer]).reactions!);
  expect(nested.copies.map(item => item.reaction.do.find(step => step.do === 'wait'))).toEqual(expect.arrayContaining([expect.objectContaining({ from: 3 })]));
});
it('un appel impossible est refusé, avec ce qui ne va pas', () => {
  expect(refused([call([{ param: 'autre', entity: 'b' }])])).toContain('ne demande pas');
  expect(refused([call([{ param: 'lampe', entity: 'nulle' }])])).toContain('« Lampe »');
  expect(refused([call([{ param: 'lampe', entity: 'sol' }])])).not.toBe('');
  expect(refused([call([{ param: 'compte', memory: 'cle' }])])).toContain('« Compte »');
  expect(refused([{ do: 'wait', seconds: 1, from: { param: 'duree' } }])).not.toBe('');
});
it('la fiche propose ce que le bloc nomme et ce qui peut le remplacer ; la phrase dit ce qui est donné', () => {
  const value = room(), bare = { ...own(value), params: undefined } as unknown as Reaction;
  expect(paramSources(value, bare).map(item => item.key)).toEqual(['entity:a', 'memory:un']);
  expect(newParam(value, bare, 'entity:a')).toMatchObject({ label: 'Lampe A', entity: 'a' });
  expect(paramChoices(value, own(value), own(value).params![0]!).map(item => item.id)).toEqual(['a', 'b', 'c']);
  expect(paramChoices(value, own(value), own(value).params![1]!).map(item => item.id)).toEqual(['un', 'deux']);
  expect(stepText(value, call(toB) as Step)).toContain('(Lampe : « Lampe B », Compte : « Compteur deux », Durée : 0,6)');
  const idle = { ...value, reactions: [value.reactions![0]!, { ...own(value), params: [...own(value).params!, { id: 'vide', label: 'Vide', value: 1 }] }] };
  expect(reactionWarnings(idle).map(item => item.text).join()).toContain('« Vide » ne sert dans aucune action');
  expect(reactionWarnings(value).map(item => item.text).join()).not.toContain('ne sert dans');
});
it('retirer ou réécrire un paramètre garde un bloc entier et des appels justes', () => {
  const value = room();
  const put = (next: Reaction) => roomSchema.parse({ ...value, reactions: settledCalls(value.reactions!.map(item => (item.id === next.id ? next : item))) });
  const less = put(withoutParam(own(value), 'duree'));
  expect(own(less).do.find(step => step.do === 'wait')).toMatchObject({ from: 0.2 });
  expect(less.reactions![0]!.do[1]).toMatchObject({ with: toB.slice(0, 2) });
  const other = put(withDefault(own(value), { id: 'lampe', label: 'Lampe', entity: 'c' }));
  expect(own(other).do[0]).toMatchObject({ entity: 'c' });
  const none = ['lampe', 'compte', 'duree'].reduce((item, id) => withoutParam(item, id), own(value));
  expect(none.params).toBeUndefined();
  expect('with' in put(none).reactions![0]!.do[1]!).toBe(false);
});
it('supprimer, copier et exporter suivent les paramètres', () => {
  const value = room();
  expect(roomSchema.parse(withoutEntities(value, new Set(['b']))).reactions![0]!.do).toHaveLength(1);
  const uses = entityUses(value, new Set(['a']));
  expect(uses.some(use => use.blocks && use.text.includes('« Lampe »'))).toBe(true);
  const made = retargetReaction(value, own(value), new Map([['a', 'c']]));
  expect('reaction' in made && made.reaction.params![0]).toMatchObject({ entity: 'c' });
  const wide = { ...value, entities: [...value.entities, { ...value.entities[0]!, id: 'a-2' }] };
  const pasted = roomSchema.parse(withCopiedLogic(wide, copiedLogic(value, wide, new Map([['a', 'a-2']]))));
  expect(pasted.reactions!.filter(item => item.params).map(item => item.params![0])).toEqual([expect.objectContaining({ entity: 'a' }), expect.objectContaining({ entity: 'a-2' })]);
  expect(JSON.stringify(gameLevel(value).room.reactions)).not.toContain('"Lampe"');
});
