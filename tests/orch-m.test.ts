import { expect, test } from 'vitest';
import { calculate, conditionHolds, innerLists, withInner, type Condition, type Step, type TermReader } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { conditionText, reactionSentence, stepText } from '../src/content/reaction-words';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: id, position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const lamp = (id: string) => ({ id, label: id, position: [2, 0.5, -2], size: [0.1, 0.1, 0.1], color: '#ffffff', solid: false, mechanism: { type: 'lamp' } });
const counter = (id: string, max = 99, min = 0) => ({ id, label: id, kind: 'counter', min, max });
const raw = (more: Record<string, unknown>, entities: unknown[] = [toggle('s'), toggle('t'), door('d'), lamp('l'), lamp('m'), lamp('k')]) => ({ ...animatedRoom({ entities, links: [] }), ...more });
const room = (more: Record<string, unknown>): Room => roomSchema.parse(raw(more));
const make = (more: Record<string, unknown>) => new World(room(more));
const refused = (more: Record<string, unknown>) => { const result = roomSchema.safeParse(raw(more)); return result.success ? '' : result.error.issues.map(item => item.message).join(' | '); };
const start = [{ on: 'level-starts' }];
const on = (entity: string) => ({ do: 'set', entity, input: 'in', value: true });

test('valeurs : opérations, division par zéro, reste toujours positif', () => {
  expect([calculate('add', 2, 3), calculate('subtract', 2, 3), calculate('multiply', 2, 3), calculate('divide', 1, 3), calculate('divide', 1, 0), calculate('modulo', -1, 6), calculate('modulo', 4, 0), calculate('min', 2, 3), calculate('max', 2, 3)])
    .toEqual([5, -1, 6, 0.333, 0, 5, 0, 2, 3]);
});

test('conditions : groupes, contraire d’un groupe, deux valeurs, état de R-01', () => {
  const read: TermReader = {
    signal: id => ({ a: true, b: false, n: 4 } as Record<string, boolean | number>)[id], memory: id => (id === 'm' ? 3 : undefined),
    declared: () => undefined, clip: () => undefined, stat: () => 7, robot: state => state === 'compact',
  };
  const all = (...terms: Condition['terms']): Condition => ({ mode: 'all', terms });
  const a = { entity: 'a', is: true } as const, b = { entity: 'b', is: true } as const;
  expect(conditionHolds({ mode: 'any', terms: [{ is: true, group: { mode: 'all', terms: [a, b] } }, { is: true, group: { mode: 'any', terms: [a, b] } }] }, read)).toBe(true);
  expect(conditionHolds(all({ is: false, group: { mode: 'all', terms: [a, b] } }), read)).toBe(true);
  expect(conditionHolds(all({ is: true, group: { mode: 'all', terms: [a, b] } }), read)).toBe(false);
  expect(conditionHolds(all({ a: { entity: 'n' }, compare: 'at-least', b: { memory: 'm' } }), read)).toBe(true);
  expect(conditionHolds(all({ a: { stat: 'jumps' }, compare: 'equal', b: 7 }, { a: { entity: 'a' }, compare: 'equal', b: 1 }), read)).toBe(true);
  expect(conditionHolds(all({ robot: 'compact', is: true }, { robot: 'holding', is: false }), read)).toBe(true);
  expect(conditionHolds(all({ robot: 'compact', is: true }), { ...read, robot: undefined } as never)).toBe(false);
});

test('« quand une condition devient vraie » : une fois à chaque passage, jamais au départ si elle l’est déjà', () => {
  const together = { mode: 'all', terms: [{ entity: 's', is: true }, { entity: 't', is: true }] };
  const world = make({ memories: [counter('n'), counter('p')], reactions: [
    { id: 'r', label: 'R', when: [{ on: 'becomes-true', if: together }], do: [{ do: 'add-memory', memory: 'n', value: 1 }] },
    { id: 'q', label: 'Q', when: [{ on: 'becomes-true', if: { mode: 'all', terms: [{ entity: 's', is: false }] } }], do: [{ do: 'add-memory', memory: 'p', value: 1 }] },
  ] });
  ticks(world, 3);
  expect(world.signalValue('p')).toBe(0);
  world.force('s', true); ticks(world, 3);
  expect(world.signalValue('n')).toBe(0);
  world.force('t', true); ticks(world, 5);
  expect(world.signalValue('n')).toBe(1);
  world.force('s', false); ticks(world, 3);
  expect(world.signalValue('p')).toBe(1);
  world.force('s', true); ticks(world, 3);
  expect(world.signalValue('n')).toBe(2);
});

test('calculer : valeurs lues à l’instant, bornes du compteur, tirage au hasard rejoué à l’identique', () => {
  const played = () => {
    const world = make({ memories: [counter('a', 9), counter('b', 9), counter('dice')], reactions: [{ id: 'r', label: 'R', when: start, do: [
      { do: 'calc', memory: 'a', a: 4 }, { do: 'calc', memory: 'b', a: { memory: 'a' }, op: 'multiply', b: { memory: 'a' } },
      { do: 'repeat', times: 12, steps: [{ do: 'calc', memory: 'dice', a: { random: [1, 6] } }, { do: 'wait', seconds: 0.1 }] },
    ] }] });
    const drawn: unknown[] = [];
    for (let index = 0; index < 45; index += 1) { ticks(world, 1); drawn.push(world.signalValue('dice')); }
    return { world, drawn: drawn.slice(3) };
  };
  const { world, drawn } = played();
  expect(world.signalValue('a')).toBe(4);
  expect(world.signalValue('b')).toBe(9);
  expect(drawn.every(value => Number(value) >= 1 && Number(value) <= 6)).toBe(true);
  expect(new Set(drawn).size).toBeGreaterThan(2);
  expect(played().drawn).toEqual(drawn);
});

test('choisir : premier cas vrai et sinon, chacun son tour, un au hasard', () => {
  const say = (value: number) => [{ do: 'calc', memory: 'out', a: value }, { do: 'wait', seconds: 0.1 }];
  const first = (level: number) => {
    const world = make({ memories: [counter('level'), counter('out')], reactions: [{ id: 'r', label: 'R', when: start, do: [
      { do: 'calc', memory: 'level', a: level }, { do: 'choose', by: 'first', else: say(30), cases: [
        { if: { mode: 'all', terms: [{ memory: 'level', compare: 'at-least', value: 5 }] }, steps: say(10) },
        { if: { mode: 'all', terms: [{ memory: 'level', compare: 'at-least', value: 2 }] }, steps: say(20) },
      ] }] }] });
    ticks(world, 10);
    return world.signalValue('out');
  };
  expect([first(7), first(3), first(0)]).toEqual([10, 20, 30]);
  const turns = (by: string) => {
    const world = make({ memories: [counter('out')], reactions: [{ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'choose', by, cases: [1, 2, 3].map(value => ({ steps: say(value) })) }] }] });
    return Array.from({ length: 9 }, () => { world.force('s', true); ticks(world, 8); world.force('s', false); ticks(world, 2); return world.signalValue('out'); });
  };
  expect(turns('turn')).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3]);
  const random = turns('random');
  expect(random.every(value => [1, 2, 3].includes(Number(value)))).toBe(true);
  expect(new Set(random).size).toBeGreaterThan(1);
});

test('bloc appelé : attendu ou non, sans déclencheur propre ; répéter s’arrête dès que la condition est vraie', () => {
  const world = make({ memories: [counter('n'), counter('after')], reactions: [
    { id: 'main', label: 'Main', when: start, do: [{ do: 'call', reaction: 'block', wait: true }, { do: 'calc', memory: 'after', a: { memory: 'n' } }] },
    { id: 'block', label: 'Bloc', when: [], do: [{ do: 'repeat', times: 'forever', until: { mode: 'all', terms: [{ memory: 'n', compare: 'at-least', value: 4 }] }, steps: [{ do: 'add-memory', memory: 'n', value: 1 }, { do: 'wait', seconds: 0.1 }] }] },
  ] });
  ticks(world, 4);
  expect(world.signalValue('after')).toBe(0);
  ticks(world, 40);
  expect(world.signalValue('n')).toBe(4);
  expect(world.signalValue('after')).toBe(4);
  expect(world.reactions!.running).toEqual([]);
});

test('une action, plusieurs objets ; attente et sauvegarde reprises au même point', () => {
  const more = { memories: [counter('n')], reactions: [{ id: 'r', label: 'R', when: start, do: [
    { ...on('l'), also: ['m', 'k'] }, { do: 'calc', memory: 'n', a: 1 }, { do: 'wait', seconds: 1, from: { memory: 'n' } }, { do: 'set', entity: 'l', input: 'in', value: false, also: ['m'] }] }] };
  const world = make(more);
  ticks(world, 10);
  expect(['l', 'm', 'k'].map(id => world.signalValue(id))).toEqual([true, true, true]);
  ticks(world, 60);
  expect(['l', 'm', 'k'].map(id => world.signalValue(id))).toEqual([false, false, true]);
});

test('validation : attente circulaire, hasard à l’envers, doublons, valeurs absentes', () => {
  const call = (id: string, to: string, wait = true) => ({ id, label: id, when: [], do: [{ do: 'call', reaction: to, ...(wait ? { wait: true } : {}) }] });
  expect(refused({ reactions: [call('a', 'b'), call('b', 'a')] })).toContain('elle ne finirait jamais');
  expect(refused({ reactions: [call('a', 'b'), call('b', 'a', false)] })).toBe('');
  expect(refused({ reactions: [call('a', 'x')] })).toContain('n’existe pas');
  const doing = (...steps: unknown[]) => refused({ memories: [counter('n')], reactions: [{ id: 'r', label: 'R', when: start, do: steps }] });
  expect(doing({ do: 'calc', memory: 'n', a: { random: [6, 1] } })).toContain('le plus petit');
  expect(doing({ do: 'calc', memory: 'n', a: 1, op: 'add' })).toContain('deux valeurs');
  expect(doing({ do: 'calc', memory: 'n', a: { entity: 'zz' } })).toContain('absent');
  expect(doing({ ...on('l'), also: ['l'] })).toContain('deux fois');
  expect(doing({ ...on('l'), also: ['s-none'] })).toContain('absent');
  expect(doing({ do: 'choose', by: 'first', cases: [{ steps: [{ do: 'wait', seconds: 1 }] }] })).toContain('attend une condition');
});

test('les textes se lisent en français ; les listes internes ont un seul chemin', () => {
  const parsed = room({ memories: [counter('Total'.toLowerCase())], reactions: [
    { id: 'r', label: 'R', when: [{ on: 'becomes-true', if: { mode: 'any', terms: [{ is: false, group: { mode: 'all', terms: [{ entity: 's', is: true }, { entity: 't', is: true }] } }, { robot: 'compact', is: true }] } }],
      do: [{ do: 'calc', memory: 'total', a: { random: [1, 6] }, op: 'add', b: 2 }, { do: 'call', reaction: 'b', wait: true }] },
    { id: 'b', label: 'B', when: [], do: [{ ...on('l'), also: ['m'] }] }] });
  const [r, b] = parsed.reactions!;
  expect(reactionSentence(parsed, r!)).toContain('R-01 est replié');
  expect(stepText(parsed, r!.do[0]!)).toContain('au hasard de 1 à 6');
  expect(reactionSentence(parsed, b!)).toContain('autre réaction');
  expect(stepText(parsed, b!.do[0]!)).toMatch(/l.* et .*m/);
  expect(conditionText(parsed, { mode: 'all', terms: [{ a: { memory: 'total' }, compare: 'at-least', b: { entity: 's' } }] })).toContain('total');
  const choose: Step = { do: 'choose', by: 'random', cases: [{ steps: [{ do: 'wait', seconds: 1 }] }, { steps: [{ do: 'wait', seconds: 2 }] }], else: [{ do: 'wait', seconds: 3 }] };
  expect(innerLists(choose).map(([key]) => key)).toEqual(['case-0', 'case-1', 'else']);
  expect(innerLists(withInner(choose, 'case-1', []))[1]![1]).toEqual([]);
});

test('les modèles « hasard », « nombre secret » et « bloc » s’écrivent dans une salle, sans migration', () => {
  let current = room({});
  for (const id of ['random-event', 'secret-number', 'block']) {
    const made = applyModel(current, reactionModels.find(model => model.id === id)!);
    expect('refusal' in made).toBe(false);
    if (!('refusal' in made)) current = roomSchema.parse(made.room);
  }
  expect(roomSchema.parse(migrateRoom(current))).toEqual(current);
  const world = new World(current);
  ticks(world, 3);
  expect(world.signalValue(current.memories![0]!.id)).toBeGreaterThanOrEqual(1);
});
