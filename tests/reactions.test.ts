import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, prop, ticks, toggle } from './animation-helpers';

const door = (id: string, position: [number, number, number] = [-3, 0.45, -3]) =>
  ({ id, label: id, position, size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const lamp = (id: string) => ({ id, label: id, position: [2, 0.5, -2], size: [0.1, 0.1, 0.1], color: '#ffffff', solid: false, mechanism: { type: 'lamp' } });
const clip = (id: string, duration = 1) => ({ id, label: id, duration, tracks: [{ id: `${id}-k`, type: 'keys', targets: ['crate'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: duration, v: [0, 0.2, 0] }] }] });

const room = (more: Record<string, unknown>, entities: unknown[] = [toggle('s'), door('d'), lamp('l')], links: unknown[] = [], animations?: unknown): Room =>
  roomSchema.parse({ ...animatedRoom({ entities, links, animations }), ...more });
const make = (more: Record<string, unknown>, entities?: unknown[], links?: unknown[], animations?: unknown) => new World(room(more, entities, links, animations));
/** The yes/no value of `id` after each of `count` steps, as a string of 1 and 0. */
const trace = (world: World, id: string, count: number) => {
  let text = '';
  for (let index = 0; index < count; index += 1) { ticks(world, 1); text += world.signalValue(id) === true ? '1' : '0'; }
  return text;
};
const press = (world: World, id: string) => {
  const entity = world.room.entities.find(item => item.id === id)!;
  const player = [...world.player];
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  const done = world.apply({ type: 'interact', entity: id });
  world.player.splice(0, 3, ...player);
  return done;
};
const valid = (more: Record<string, unknown>, entities?: unknown[], links?: unknown[]) =>
  roomSchema.safeParse({ ...animatedRoom({ entities: entities ?? [toggle('s'), door('d'), lamp('l')], links: links ?? [] }), ...more });

test('schéma v33 : une salle v32 se relit à l’identique, sans réaction ni moteur de réactions', () => {
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(33);
  const current = room({});
  expect(roomSchema.parse(migrateRoom({ ...current, schemaVersion: 32 }))).toEqual(current);
  expect(new World(current).reactions).toBeUndefined();
});

test('validation : objets, entrées, mémoires et maître unique d’une entrée', () => {
  const when = [{ on: 'turns-on', entity: 's' }];
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set', entity: 'd', input: 'in', value: true }] }] }).success).toBe(true);
  // An object that is not there, an input it does not have, the wrong kind of value.
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set', entity: 'x', input: 'in', value: true }] }] }).success).toBe(false);
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set', entity: 'd', input: 'speed', value: true }] }] }).success).toBe(false);
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set-number', entity: 'd', input: 'in', value: 2 }] }] }).success).toBe(false);
  // An input linked in the wiring has one master: no reaction commands it.
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set', entity: 'd', input: 'in', value: true }] }] }, undefined, [{ from: 's', to: 'd' }]).success).toBe(false);
  // A logic block is not commanded by a reaction.
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set', entity: 'g', input: 'a', value: true }] }] }, [toggle('s'), logic('g', { type: 'and' })]).success).toBe(false);
  // « est actionné » for what the player operates only; a number is compared, not « turns on ».
  expect(valid({ reactions: [{ id: 'r', label: 'R', when: [{ on: 'activated', entity: 'l' }], do: [{ do: 'wait', seconds: 1 }] }] }).success).toBe(false);
  // Memories: unique, not named like an object, of the right kind; steps that exist.
  const memories = [{ id: 'n', label: 'N', kind: 'counter', max: 3 }, { id: 'e', label: 'E', kind: 'steps', values: ['a', 'b'] }];
  expect(valid({ memories, reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'add-memory', memory: 'n', value: 1 }, { do: 'set-memory', memory: 'e', value: 'b' }] }] }).success).toBe(true);
  expect(valid({ memories, reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'set-memory', memory: 'e', value: 'c' }] }] }).success).toBe(false);
  expect(valid({ memories, reactions: [{ id: 'r', label: 'R', when, do: [{ do: 'toggle-memory', memory: 'n' }] }] }).success).toBe(false);
  expect(valid({ memories: [{ id: 's', label: 'S', kind: 'flag' }] }).success).toBe(false);
  // Three levels of « Répéter » and « Si » at most.
  const deep = { do: 'repeat', times: 2, steps: [{ do: 'repeat', times: 2, steps: [{ do: 'repeat', times: 2, steps: [{ do: 'repeat', times: 2, steps: [{ do: 'wait', seconds: 1 }] }] }] }] };
  expect(valid({ reactions: [{ id: 'r', label: 'R', when, do: [deep] }] }).success).toBe(false);
});

test('« Quand on actionne l’interrupteur : ouvrir, attendre 0,2 s, fermer » — une porte commandée par une réaction', () => {
  const world = make({ reactions: [{ id: 'r', label: 'Sas', when: [{ on: 'activated', entity: 's' }], do: [
    { do: 'set', entity: 'd', input: 'in', value: true }, { do: 'wait', seconds: 0.2 }, { do: 'set', entity: 'd', input: 'in', value: false },
  ] }] });
  expect(trace(world, 'd', 2)).toBe('00');
  expect(press(world, 's')).toBe(true);
  // Opened at the next step, held 0.2 s (six steps), closed after.
  expect(trace(world, 'd', 9)).toBe('111111000');
  // The switch that was operated is still on: the reaction does not follow it, it reacted.
  expect(world.signalValue('s')).toBe(true);
});

test('déclencheurs : devient actif, inactif, actif depuis N s, chaque N s, début du niveau', () => {
  const world = make({ memories: [{ id: 'n', label: 'N', kind: 'counter', max: 99 }, { id: 'h', label: 'H', kind: 'counter', max: 99 }, { id: 'c', label: 'C', kind: 'counter', max: 99 }, { id: 'go', label: 'Go', kind: 'flag' }],
    reactions: [
      { id: 'on', label: 'On', when: [{ on: 'turns-on', entity: 's' }, { on: 'turns-off', entity: 's' }], do: [{ do: 'add-memory', memory: 'n', value: 1 }] },
      { id: 'held', label: 'Held', when: [{ on: 'held', entity: 's', seconds: 0.1 }], do: [{ do: 'add-memory', memory: 'h', value: 1 }] },
      { id: 'clock', label: 'Clock', when: [{ on: 'every', seconds: 0.5 }], do: [{ do: 'add-memory', memory: 'c', value: 1 }] },
      { id: 'start', label: 'Start', when: [{ on: 'level-starts' }], do: [{ do: 'set-memory', memory: 'go', value: true }] },
    ] });
  ticks(world, 1);
  expect(world.signalValue('go')).toBe(true);
  world.force('s', true);
  ticks(world, 10);
  world.force('s', false);
  ticks(world, 20);
  // One rising and one falling edge; « held 0.1 s » once for the stay; a clock tick each 0.5 s (31 steps).
  expect([world.signalValue('n'), world.signalValue('h'), world.signalValue('c')]).toEqual([2, 1, 2]);
});

test('relance : ignorer, recommencer, mettre en file ; « une seule fois »', () => {
  const steps = [{ do: 'add-memory', memory: 'n', value: 1 }, { do: 'wait', seconds: 0.5 }];
  const run = (rerun: string, once = false) => {
    const world = make({ memories: [{ id: 'n', label: 'N', kind: 'counter', max: 99 }], reactions: [{ id: 'r', label: 'R', rerun, ...(once ? { once: true } : {}), when: [{ on: 'turns-on', entity: 's' }], do: steps }] });
    for (let index = 0; index < 3; index++) { world.force('s', true); ticks(world, 2); world.force('s', false); ticks(world, 2); }
    ticks(world, 40);
    return world.signalValue('n');
  };
  expect(run('ignore')).toBe(1);
  expect(run('restart')).toBe(3);
  // Queued: once more after the first, whatever the number of triggers in between.
  expect(run('queue')).toBe(2);
  const once = make({ memories: [{ id: 'n', label: 'N', kind: 'counter', max: 99 }], reactions: [{ id: 'r', label: 'R', once: true, when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'add-memory', memory: 'n', value: 1 }] }] });
  for (let index = 0; index < 3; index++) { once.force('s', true); ticks(once, 2); once.force('s', false); ticks(once, 2); }
  expect(once.signalValue('n')).toBe(1);
});

test('« Basculer » et la condition « seulement si » ; un compteur borné et « atteint »', () => {
  const world = make({
    memories: [{ id: 'n', label: 'Appuis', kind: 'counter', min: 0, max: 3 }],
    reactions: [
      { id: 'count', label: 'Compter', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'add-memory', memory: 'n', value: 1 }, { do: 'toggle', entity: 'l', input: 'in' }] },
      { id: 'open', label: 'Ouvrir', when: [{ on: 'memory-reaches', memory: 'n', compare: 'equal', value: 3 }], if: { mode: 'all', terms: [{ entity: 'l', is: true }] }, do: [{ do: 'set', entity: 'd', input: 'in', value: true }] },
    ] });
  const lit: boolean[] = [];
  for (let index = 0; index < 3; index++) { press(world, 's'); ticks(world, 3); lit.push(world.signalValue('l') === true); }
  expect(lit).toEqual([true, false, true]);
  expect(world.signalValue('n')).toBe(3);
  expect(world.signalValue('d')).toBe(true);
  // Bounded: a fourth press keeps 3, and « reaches » does not fire again.
  press(world, 's'); ticks(world, 3);
  expect(world.signalValue('n')).toBe(3);
});

test('« Répéter », « Si… sinon », étapes nommées, messages reçus au pas suivant', () => {
  const world = make({
    memories: [{ id: 'n', label: 'N', kind: 'counter', max: 99 }, { id: 'e', label: 'Étape', kind: 'steps', values: ['fermé', 'armé', 'ouvert'] }],
    reactions: [
      { id: 'blink', label: 'Clignoter', when: [{ on: 'turns-on', entity: 's' }], do: [
        { do: 'repeat', times: 3, steps: [{ do: 'set', entity: 'l', input: 'in', value: true }, { do: 'wait', seconds: 0.1 }, { do: 'set', entity: 'l', input: 'in', value: false }, { do: 'wait', seconds: 0.1 }, { do: 'add-memory', memory: 'n', value: 1 }] },
        { do: 'if', if: { mode: 'all', terms: [{ memory: 'n', compare: 'at-least', value: 3 }] }, then: [{ do: 'set-memory', memory: 'e', value: 'armé' }], else: [{ do: 'set-memory', memory: 'e', value: 'fermé' }] },
        { do: 'send', message: 'fini' },
      ] },
      { id: 'heard', label: 'Reçu', when: [{ on: 'message', message: 'fini' }], if: { mode: 'all', terms: [{ memory: 'e', step: 'armé' }] }, do: [{ do: 'set', entity: 'd', input: 'in', value: true }] },
    ] });
  world.force('s', true);
  // Three blinks of 3 + 3 steps.
  expect(trace(world, 'l', 18)).toBe('111000111000111000');
  ticks(world, 2);
  expect(world.signalValue('n')).toBe(3);
  expect(world.signalValue('e')).toBe(2);
  expect(world.signalValue('d')).toBe(true);
});

test('garde-fou : « Répéter sans fin » sans attente s’arrête, le jeu continue', () => {
  const world = make({ memories: [{ id: 'n', label: 'N', kind: 'counter', max: 9999 }], reactions: [{ id: 'loop', label: 'Boucle', when: [{ on: 'level-starts' }], do: [{ do: 'repeat', times: 'forever', steps: [{ do: 'add-memory', memory: 'n', value: 1 }] }] }] });
  ticks(world, 3);
  expect(world.reactions!.running).toEqual([]);
  expect(Number(world.signalValue('n'))).toBeLessThanOrEqual(256);
});

test('sauvegarde au milieu d’une attente : la suite reprend à l’identique', () => {
  const more = { memories: [{ id: 'n', label: 'N', kind: 'counter', max: 99 }], reactions: [{ id: 'r', label: 'R', when: [{ on: 'activated', entity: 's' }], do: [
    { do: 'set', entity: 'd', input: 'in', value: true }, { do: 'repeat', times: 4, steps: [{ do: 'wait', seconds: 0.2 }, { do: 'add-memory', memory: 'n', value: 1 }] }, { do: 'set', entity: 'd', input: 'in', value: false },
  ] }] };
  const straight = make(more);
  press(straight, 's');
  ticks(straight, 10);
  const saved = straight.snapshot();
  expect(saved.reactions?.running.r).toBeDefined();
  const restored = World.restore(room(more), JSON.parse(JSON.stringify(saved)))!;
  expect(restored).toBeDefined();
  expect(restored.signalValue('d')).toBe(true);
  const a = trace(straight, 'd', 30);
  const b = trace(restored, 'd', 30);
  expect(b).toBe(a);
  expect(restored.signalValue('n')).toBe(straight.signalValue('n'));
  expect(restored.signalValue('n')).toBe(4);
});

test('une lampe allumée au départ et commandée par une réaction reste allumée jusqu’à « Éteindre »', () => {
  const world = make({ reactions: [{ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'set', entity: 'lt', input: 'in', value: false }] }] }, [toggle('s'), light('lt', [0, 2.6, 0], true)]);
  ticks(world, 2);
  expect(world.active('lt')).toBe(true);
  world.force('s', true);
  ticks(world, 2);
  expect(world.active('lt')).toBe(false);
});

test('animations : jouer, attendre la fin, « se termine » ; sons et messages pour la séance', () => {
  const world = make({
    memories: [{ id: 'fin', label: 'Fin', kind: 'flag' }],
    reactions: [
      { id: 'go', label: 'Go', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'sound', cue: 'click' }, { do: 'play', clip: 'lift' }, { do: 'wait-clip', clip: 'lift' }, { do: 'say', text: 'Monté', seconds: 1 }] },
      { id: 'end', label: 'Fin', when: [{ on: 'clip-ends', clip: 'lift' }], do: [{ do: 'set-memory', memory: 'fin', value: true }] },
    ] }, [toggle('s'), prop('crate', [1, 0.2, 1])], [], { clips: [clip('lift', 0.5)], cameras: [] });
  world.force('s', true);
  ticks(world, 1);
  expect(world.reactionCues).toEqual(['click']);
  ticks(world, 1);
  expect(world.reactionCues).toEqual([]);
  ticks(world, 20);
  expect(world.signalValue('fin')).toBe(true);
  expect(world.announcements()[0]?.message).toBe('Monté');
  ticks(world, 40);
  expect(world.announcements()).toEqual([]);
});

test('objectifs : une étape peut observer une mémoire', () => {
  const world = make({
    memories: [{ id: 'ok', label: 'Résolu', kind: 'flag' }],
    reactions: [{ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'set-memory', memory: 'ok', value: true }] }],
    objectives: { order: 'any', steps: [{ id: 'resolu', signal: 'ok', expected: true }] },
  });
  ticks(world, 2);
  expect(world.objectiveProgress?.complete).toBe(false);
  world.force('s', true);
  ticks(world, 3);
  expect(world.objectiveProgress).toEqual({ proven: [0], complete: true });
});
