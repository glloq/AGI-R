import { expect, test } from 'vitest';
import { migrateRoom, roomSchema, ROOM_SCHEMA_VERSION } from '../src/content/room';
import { automationBlocksRoom } from '../src/content/automation-blocks-lab';
import { withLabObjectives } from '../src/content/sandbox-objectives';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, ticks, toggle } from './animation-helpers';

const parse = (entities: unknown[], links: unknown[], more: Record<string, unknown> = {}) =>
  roomSchema.parse({ ...animatedRoom({ entities, links, animations: { clips: [], cameras: [] } }), ...more });
const make = (entities: unknown[], links: unknown[], more: Record<string, unknown> = {}) => new World(parse(entities, links, more));
/** The yes/no value of `id` after each of `count` steps, as a string of 1 and 0. */
const trace = (world: World, id: string, count: number) => {
  let text = '';
  for (let index = 0; index < count; index += 1) { ticks(world, 1); text += world.signalValue(id) === true ? '1' : '0'; }
  return text;
};
const press = (world: World, id: string) => { world.force(id, true); ticks(world, 2); world.force(id, false); ticks(world, 2); };

test('minuterie « pendant » : active la durée réglée à chaque déclenchement, même si l’entrée reste', () => {
  const world = make([toggle('a'), logic('t', { type: 'signal-timer', seconds: 0.2, mode: 'pulse' })], [{ from: 'a', to: 't' }]);
  expect(trace(world, 't', 3)).toBe('000');
  world.force('a', true);
  // 0.2 s at 30 steps a second: six steps, then off although the input is still on.
  expect(trace(world, 't', 10)).toBe('1111110000');
  // A new trigger starts the time again, also while the pulse lasts.
  world.force('a', false); ticks(world, 1); world.force('a', true);
  expect(trace(world, 't', 3)).toBe('111');
  world.force('a', false); ticks(world, 1); world.force('a', true);
  expect(trace(world, 't', 8)).toBe('11111100');
  // An input on from the start is not a trigger.
  const held = make([toggle('a', [3, 0.5, 3], true), logic('t', { type: 'signal-timer', seconds: 0.2, mode: 'pulse' })], [{ from: 'a', to: 't' }]);
  expect(trace(held, 't', 4)).toBe('0000');
});

test('minuterie « par intermittence » : un cycle par durée, tant que l’entrée est active, ou toujours sans fil', () => {
  const free = make([logic('t', { type: 'signal-timer', seconds: 0.2, mode: 'repeat' })], []);
  expect(trace(free, 't', 15)).toBe('111000111000111');
  const world = make([toggle('a'), logic('t', { type: 'signal-timer', seconds: 0.2, mode: 'repeat' })], [{ from: 'a', to: 't' }]);
  expect(trace(world, 't', 4)).toBe('0000');
  world.force('a', true);
  expect(trace(world, 't', 8)).toBe('11100011');
  // Stopped, it starts a new cycle from its beginning.
  world.force('a', false);
  expect(trace(world, 't', 2)).toBe('00');
  world.force('a', true);
  expect(trace(world, 't', 4)).toBe('1110');
  // The default mode is the one of before: on once the input has held.
  const hold = make([toggle('a'), logic('t', { type: 'signal-timer', seconds: 0.1 })], [{ from: 'a', to: 't' }]);
  hold.force('a', true);
  expect(trace(hold, 't', 5)).toBe('00111');
});

test('mémoire : « toggle » l’inverse à chaque déclenchement ; « set » et « reset » passent avant', () => {
  const world = make([toggle('a'), toggle('s', [2, 0.5, 2]), toggle('r', [1, 0.5, 2]), logic('m', { type: 'latch', initial: false })],
    [{ from: 'a', to: 'm', input: 'toggle' }, { from: 's', to: 'm', input: 'set' }, { from: 'r', to: 'm', input: 'reset' }]);
  const seen: unknown[] = [];
  for (let index = 0; index < 4; index += 1) { press(world, 'a'); seen.push(world.signalValue('m')); }
  expect(seen).toEqual([true, false, true, false]);
  // Held on, the input flips once.
  world.force('a', true); ticks(world, 6);
  expect(world.signalValue('m')).toBe(true);
  world.force('r', true); ticks(world, 2);
  expect(world.signalValue('m')).toBe(false);
  world.force('a', false); ticks(world, 2); world.force('a', true); ticks(world, 2);
  expect(world.signalValue('m')).toBe(false);
  world.force('r', false); world.force('s', true); ticks(world, 2);
  expect(world.signalValue('m')).toBe(true);
});

test('compteur : +1, −1, remise au minimum, bornes ou tour complet ; son état survit à un instantané', () => {
  const blocks = (wrap: boolean) => [toggle('u'), toggle('d', [2, 0.5, 2]), toggle('z', [1, 0.5, 2]), logic('n', { type: 'count', min: 1, max: 3, wrap }),
    logic('trois', { type: 'compare', mode: 'equal', value: 3 }), light('lampe')];
  const links = [{ from: 'u', to: 'n', input: 'up' }, { from: 'd', to: 'n', input: 'down' }, { from: 'z', to: 'n', input: 'reset' }, { from: 'n', to: 'trois' }, { from: 'trois', to: 'lampe' }];
  const world = make(blocks(false), links);
  expect(world.signalValue('n')).toBe(1);
  press(world, 'u'); press(world, 'u');
  expect(world.signalValue('n')).toBe(3);
  expect(world.active('lampe')).toBe(true);
  press(world, 'u');
  expect(world.signalValue('n')).toBe(3);
  press(world, 'd');
  expect(world.signalValue('n')).toBe(2);

  // Restored while `up` is held: the held input is not counted again.
  world.force('u', true); ticks(world, 2);
  expect(world.signalValue('n')).toBe(3);
  const saved = world.snapshot();
  expect(saved.edges).toEqual({ n: 1 });
  const again = World.restore(parse(blocks(false), links), structuredClone(saved))!;
  expect(again).toBeDefined();
  again.force('u', true); ticks(again, 3);
  expect(again.signalValue('n')).toBe(3);

  world.force('u', false); world.force('z', true); ticks(world, 2);
  expect(world.signalValue('n')).toBe(1);
  press(world, 'd');
  expect(world.signalValue('n')).toBe(1);

  const round = make(blocks(true), links);
  press(round, 'u'); press(round, 'u'); press(round, 'u');
  expect(round.signalValue('n')).toBe(1);
  press(round, 'd');
  expect(round.signalValue('n')).toBe(3);
});

test('calcul et valeur : cinq opérations ; un oui/non donne deux valeurs, sans fil une constante', () => {
  const world = make([toggle('a'), logic('x', { type: 'to-number', low: 0.2, high: 0.8 }), logic('k', { type: 'to-number', low: 5 }), logic('un', { type: 'to-number' }),
    ...(['add', 'subtract', 'multiply', 'min', 'max'] as const).map(operation => logic(operation, { type: 'sum', operation })), logic('somme', { type: 'sum' })],
  [{ from: 'a', to: 'x' }, { from: 'a', to: 'un' }, ...['add', 'subtract', 'multiply', 'min', 'max', 'somme'].flatMap(id => [{ from: 'x', to: id, input: 'a' }, { from: 'k', to: id, input: 'b' }])]);
  ticks(world, 1);
  const read = () => ['x', 'k', 'un', 'add', 'subtract', 'multiply', 'min', 'max', 'somme'].map(id => Number(Number(world.signalValue(id)).toFixed(3)));
  expect(read()).toEqual([0.2, 5, 0, 5.2, -4.8, 1, 0.2, 5, 5.2]);
  world.force('a', true); ticks(world, 1);
  expect(read()).toEqual([0.8, 5, 1, 5.8, -4.2, 4, 0.8, 5, 5.8]);
});

test('état du jeu : le niveau a commencé, une étape des objectifs est atteinte, toutes le sont', () => {
  const objectives = { order: 'any', steps: [{ id: 'lampe-allumee', signal: 'lampe', expected: true }, { id: 'second', signal: 'b', expected: true }] };
  const world = make([toggle('a'), toggle('b', [2, 0.5, 2]), light('lampe'), logic('debut', { type: 'game-state', read: 'started' }),
    logic('etape', { type: 'game-state', read: 'objective', step: 'lampe-allumee' }), logic('fini', { type: 'game-state', read: 'complete' }), light('bravo', [1, 2.6, 0])],
  [{ from: 'a', to: 'lampe' }, { from: 'fini', to: 'bravo' }], { objectives });
  // Off before the first step: what it starts sees it turn on.
  expect(world.signalValue('debut')).toBe(false);
  ticks(world, 1);
  expect([world.signalValue('debut'), world.signalValue('etape'), world.signalValue('fini')]).toEqual([true, false, false]);
  world.force('a', true); ticks(world, 2);
  expect([world.signalValue('etape'), world.signalValue('fini')]).toEqual([true, false]);
  // An objective proven stays proven.
  world.force('a', false); world.force('b', true); ticks(world, 2);
  expect([world.signalValue('etape'), world.signalValue('fini'), world.active('bravo')]).toEqual([true, true, true]);
});

test('schéma v27 : une salle d’avant se relit à l’identique ; les réglages impossibles sont refusés en mots', () => {
  expect(ROOM_SCHEMA_VERSION).toBe(27);
  const old = { ...parse([toggle('a'), logic('s', { type: 'sum' }), logic('n', { type: 'to-number' }), logic('t', { type: 'signal-timer', seconds: 2 }), logic('m', { type: 'latch', initial: true })],
    [{ from: 'a', to: 'm', input: 'set' }]), schemaVersion: 26 } as Record<string, unknown>;
  // As a v26 document was written: without the fields of v27.
  old.entities = (old.entities as { mechanism?: Record<string, unknown> }[]).map(entity => {
    if (!entity.mechanism) return entity;
    const mechanism = Object.fromEntries(Object.entries(entity.mechanism).filter(([key]) => !['operation', 'low', 'high', 'mode'].includes(key)));
    return { ...entity, mechanism };
  });
  const room = roomSchema.parse(migrateRoom(old));
  expect(room.schemaVersion).toBe(27);
  const kinds = Object.fromEntries(room.entities.flatMap(entity => (entity.mechanism ? [[entity.id, entity.mechanism]] : [])));
  expect(kinds.s).toEqual({ type: 'sum', operation: 'add' });
  expect(kinds.n).toEqual({ type: 'to-number', low: 0, high: 1 });
  expect(kinds.t).toEqual({ type: 'signal-timer', seconds: 2, mode: 'hold' });
  expect(kinds.m).toEqual({ type: 'latch', initial: true });

  const refused = (mechanism: Record<string, unknown>) => roomSchema.safeParse(animatedRoom({ entities: [logic('x', mechanism)], links: [], animations: { clips: [], cameras: [] } })).error?.issues.map(issue => issue.message) ?? [];
  expect(refused({ type: 'count', min: 4, max: 4 })).toEqual(['Compteur : le maximum doit dépasser le minimum.']);
  expect(refused({ type: 'game-state', read: 'objective', step: 'inconnue' })).toEqual(['État du jeu : choisissez une étape des objectifs du niveau (Réglages niveau › Objectifs).']);
  expect(refused({ type: 'game-state', read: 'started', step: 'x' })).toEqual(['État du jeu : une étape ne se choisit que pour « objectif atteint ».']);
  expect(refused({ type: 'game-state', read: 'complete' })).toEqual([]);
});

test('scène « automates » : chaque bloc fait ce que sa cellule annonce, et le niveau dit qu’il est fini', () => {
  const world = new World(roomSchema.parse(withLabObjectives('automates', automationBlocksRoom())));
  const on = (id: string) => world.signalValue(id) === true;
  ticks(world, 2);
  expect([on('started'), on('running-lamp'), on('all-done')]).toEqual([true, true, false]);
  // The beacon: on half of each second, by itself.
  expect(trace(world, 'beacon', 60).match(/1+|0+/g)!.map(run => run.length).slice(1, 3)).toEqual([15, 15]);

  // West: four seconds from the arrival, although the plate stays pressed.
  world.force('pulse-plate', true); ticks(world, 2);
  expect(on('pulse-door')).toBe(true);
  ticks(world, 110);
  expect(on('pulse-door')).toBe(true);
  ticks(world, 15);
  expect(on('pulse-door')).toBe(false);
  // Next: each arrival flips the lamp.
  press(world, 'flip-plate');
  expect(on('flip-lamp')).toBe(true);
  // Next: three presses; the fourth is one too many, « zéro » starts again.
  for (let index = 0; index < 3; index += 1) press(world, 'count-button');
  expect([world.signalValue('total'), on('three-lamp')]).toEqual([3, true]);
  // East: 3 × 2 crans.
  world.force('fast-switch', true); world.force('gear-button', 2); ticks(world, 2);
  expect([world.signalValue('speed'), world.signalValue('product'), on('product-lamp')]).toEqual([3, 6, true]);
  ticks(world, 2);
  expect([world.objectiveProgress?.complete, on('all-done'), on('done-lamp')]).toEqual([true, true, true]);
});
