import { expect, test } from 'vitest';
import type { AnimationClip, AnimationTrack } from '../src/content/animation/schema';
import { roomSchema } from '../src/content/room';
import { applyRule, actionText, ruleActions, ruleSources, ruleText, type RuleAction, type RuleSource } from '../src/content/wiring-rules';
import { connect, WIRING, wiringGraph } from '../src/content/wiring-graph';
import { World } from '../src/runtime/world';
import { animatedRoom, clipState, light, logic, prop, ticks, toggle } from './animation-helpers';

const slide: AnimationTrack = { id: 'bouge', type: 'keys', enabled: true, targets: ['caisse'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [1, 0, 0] }] } as AnimationTrack;
const clipOf = (id: string, label: string, tracks: AnimationTrack[], more: Partial<AnimationClip> = {}) =>
  ({ id, label, duration: 1, tracks, ...more }) as AnimationClip;

// A switch, a second switch, a lamp, a crate that an animation moves, a cinematic, an endless ambience.
const room = (links: unknown[] = []) => roomSchema.parse(animatedRoom({
  entities: [
    { ...toggle('a'), label: 'Interrupteur' }, { ...toggle('b', [3, 0.5, 2]), label: 'Second interrupteur' },
    { ...light('lampe'), label: 'Lampe' }, prop('caisse', [1, 0.2, 1]),
    logic('somme', { type: 'sum' }),
  ],
  links,
  animations: {
    clips: [
      clipOf('glisse', 'Glissière', [slide]),
      clipOf('arrivee', 'Arrivée', [slide], { cinematic: { lock: 'move', skippable: true } }),
      clipOf('ronde', 'Ronde', [slide], { autoplay: true, loop: 'loop' }),
    ],
    cameras: [],
  },
}));
const source = (current: ReturnType<typeof room>, key: string) => ruleSources(current).find(item => item.key === key)!;
const action = (current: ReturnType<typeof room>, from: RuleSource, key: string, negate = false) => ruleActions(current, from, { negate }).find(item => item.key === key)!;
const done = <T,>(result: T | { readonly refusal: string }) => {
  if (typeof result === 'object' && result !== null && 'refusal' in result) throw new Error(result.refusal);
  return result;
};

test('après « Quand » : les objets qui émettent, puis l’état de chaque animation, puis les blocs logiques', () => {
  const current = room();
  expect(ruleSources(current).filter(item => item.clip === 'arrivee').map(item => [item.subject, item.state])).toEqual([['« Arrivée » (cinématique)', 'terminée'], ['« Arrivée » (cinématique)', 'en cours']]);
  expect(ruleSources(current).map(item => [item.key, item.label, item.group])).toEqual([
    ['a', 'Interrupteur', 'object'], ['b', 'Second interrupteur', 'object'],
    ['@glisse:done', '« Glissière » (animation) est terminée', 'animation'], ['@glisse:running', '« Glissière » (animation) est en cours', 'animation'],
    ['@arrivee:done', '« Arrivée » (cinématique) est terminée', 'animation'], ['@arrivee:running', '« Arrivée » (cinématique) est en cours', 'animation'],
    // An endless loop is never done.
    ['@ronde:running', '« Ronde » (animation) est en cours', 'animation'],
    ['somme', 'somme', 'logic'],
  ]);
});

test('après « alors » : des actions nommées par ce qu’elles font, compatibles avec la source', () => {
  const current = room([{ from: 'b', to: 'lampe' }]);
  const actions = ruleActions(current, source(current, 'a'));
  expect(actions.map(item => [item.key, item.label, item.group, item.taken])).toEqual([
    ['lampe/in', 'Allumer « Lampe »', 'object', 'b'],
    ['@glisse/start', 'Lancer « Glissière » (animation)', 'animation', undefined], ['@glisse/stop', 'Arrêter « Glissière » (animation)', 'animation', undefined],
    ['@arrivee/start', 'Lancer « Arrivée » (cinématique)', 'animation', undefined], ['@arrivee/stop', 'Arrêter « Arrivée » (cinématique)', 'animation', undefined],
    ['@ronde/start', 'Lancer « Ronde » (animation)', 'animation', undefined], ['@ronde/stop', 'Arrêter « Ronde » (animation)', 'animation', undefined],
    // A yes/no may also set a number, with two values to give.
    ['somme/a', 'Envoyer à « somme » (a) à…', 'logic', undefined], ['somme/b', 'Envoyer à « somme » (b) à…', 'logic', undefined],
  ]);
  // A number commands numbers only; a source never commands itself, nor what it commands already.
  expect(ruleActions(current, source(current, 'somme')).map(item => item.key)).toEqual([]);
  expect(ruleActions(current, source(current, 'b')).some(item => item.key === 'lampe/in')).toBe(false);
  // The state of an animation does not start that same animation.
  expect(ruleActions(current, source(current, '@glisse:done')).some(item => item.clip === 'glisse')).toBe(false);
});

test('une règle vers une animation crée son contrôleur en coulisses, et l’animation joue', () => {
  const current = room();
  const from = source(current, 'a');
  const result = done(applyRule(current, from, action(current, from, '@glisse/start')));
  expect(result.made.map(entity => [entity.id, entity.label, entity.backstage, entity.mechanism])).toEqual([
    ['controle-glisse', 'Contrôle · Glissière', true, { type: 'animation', clip: 'glisse', mode: 'trigger' }],
  ]);
  expect(result.room.links).toEqual([{ from: 'a', to: 'controle-glisse', input: 'start' }]);
  expect(result.focus).toBe('controle-glisse');
  expect(result.text).toBe('Quand « Interrupteur » est actif : Lancer « Glissière » (animation) (bloc ajouté en coulisses : « Contrôle · Glissière »). Ctrl+Z pour revenir.');
  const valid = roomSchema.parse(result.room);
  // Once the controller exists, its commands are ordinary inputs, named after the animation.
  const again = ruleActions(valid, source(valid, 'b'));
  expect(again.filter(item => item.clip === 'glisse').map(item => [item.key, item.label])).toEqual([
    ['controle-glisse/start', 'Lancer « Glissière » (animation)'], ['controle-glisse/stop', 'Arrêter « Glissière » (animation)'],
    ['controle-glisse/reset', 'Remettre au début « Glissière » (animation)'], ['controle-glisse/pause', 'Mettre en pause « Glissière » (animation)'],
    ['controle-glisse/enable', 'Autoriser « Glissière » (animation)'], ['controle-glisse/reverse', 'Jouer à l’envers « Glissière » (animation)'],
  ]);
  // The controller says « en cours » by its output: no reader is made for that.
  expect(ruleSources(valid).filter(item => item.clip === 'glisse').map(item => [item.key, item.entity])).toEqual([['@glisse:done', undefined], ['@glisse:running', 'controle-glisse']]);
  expect(ruleSources(valid).some(item => item.key === 'controle-glisse')).toBe(false);
  const running = ruleSources(valid).find(item => item.key === '@glisse:running')!;
  const lit = applyRule(valid, running, ruleActions(valid, running).find(item => item.key === 'lampe/in')!);
  expect('refusal' in lit ? lit.refusal : [lit.made.length, lit.room.links.at(-1), lit.text]).toEqual([0, { from: 'controle-glisse', to: 'lampe', input: 'in' }, 'Quand « Glissière » (animation) est en cours : Allumer « Lampe ». Ctrl+Z pour revenir.']);
  expect(ruleText(valid, valid.links[0]!)).toBe('Quand « Interrupteur » est actif : Lancer « Glissière » (animation)');
  expect(actionText(valid, { label: 'x', mechanism: { type: 'animation', clip: 'glisse', mode: 'follow' } }, 'start')).toBe('Jouer « Glissière » (animation) tant que le signal dure');

  // In the graph, a controller shows what an author wires: the rest folds until something drives it.
  const node = (graph: ReturnType<typeof wiringGraph>) => graph.nodes.find(item => item.id === 'controle-glisse')!;
  const folded = node(wiringGraph(valid));
  expect([folded.inputs.map(input => input.name), folded.folded, folded.h]).toEqual([['start', 'stop'], 6, WIRING.head + 3 * WIRING.row + WIRING.foot]);
  const whole = node(wiringGraph(valid, undefined, true));
  expect([whole.inputs.length, whole.folded, whole.h]).toEqual([8, 0, WIRING.head + 8 * WIRING.row + WIRING.foot]);
  const paused = node(wiringGraph(connect(valid, 'b', 'controle-glisse', 'pause')));
  expect([paused.inputs.map(input => input.name), paused.folded]).toEqual([['start', 'stop', 'pause'], 5]);

  // In the game: the switch starts the clip.
  const world = new World(valid);
  // A test tool of the atelier: an actuator held active is on whatever drives it, until released.
  expect(world.active('lampe')).toBe(false);
  world.force('lampe', true);
  expect(world.active('lampe')).toBe(true);
  world.force('lampe', undefined);
  expect(world.active('lampe')).toBe(false);
  expect(clipState(world, 'glisse').status).toBe('idle');
  world.force('a', true);
  ticks(world, 3);
  expect(clipState(world, 'glisse').status).toBe('playing');
});

test('lancer une animation qui démarrait seule la fait attendre ; « est terminée » crée son lecteur ; « est inactif » son inverseur', () => {
  let current = room();
  let from = source(current, 'a');
  const started = done(applyRule(current, from, action(current, from, '@ronde/start')));
  expect(started.room.animations!.clips.find(clip => clip.id === 'ronde')!.autoplay).toBe(false);
  expect(started.text).toContain('« Ronde » ne démarre plus avec le niveau');
  // Stopping it leaves it starting by itself.
  expect(done(applyRule(current, from, action(current, from, '@ronde/stop'))).room.animations!.clips.find(clip => clip.id === 'ronde')!.autoplay).toBe(true);

  // « Quand la cinématique est terminée, allumer la lampe ».
  from = source(current, '@arrivee:done');
  expect(from.entity).toBeUndefined();
  const ended = done(applyRule(current, from, action(current, from, 'lampe/in')));
  expect(ended.made.map(entity => [entity.id, entity.label, entity.mechanism])).toEqual([['fin-arrivee', 'Fin · Arrivée', { type: 'animation-state', clip: 'arrivee', read: 'done' }]]);
  expect(ended.room.links).toEqual([{ from: 'fin-arrivee', to: 'lampe', input: 'in' }]);
  expect(ended.text).toBe('Quand « Arrivée » (cinématique) est terminée : Allumer « Lampe » (bloc ajouté en coulisses : « Fin · Arrivée »). Ctrl+Z pour revenir.');
  current = roomSchema.parse(ended.room);
  // The reader is then listed once, by what it reads, and reused.
  expect(ruleSources(current).filter(item => item.clip === 'arrivee').map(item => [item.key, item.entity])).toEqual([['@arrivee:done', 'fin-arrivee'], ['@arrivee:running', undefined]]);
  expect(ruleSources(current).some(item => item.key === 'fin-arrivee')).toBe(false);

  // « Quand l’interrupteur est inactif » : one inverter, made once, reused by the next rule.
  from = source(current, 'a');
  const off = done(applyRule(current, from, action(current, from, '@glisse/start', true), { negate: true }));
  expect(off.made.map(entity => [entity.label, entity.mechanism?.type, entity.backstage])).toEqual([['Inverse · Interrupteur', 'not', true], ['Contrôle · Glissière', 'animation', true]]);
  const inverter = off.made[0]!.id;
  expect(off.room.links).toContainEqual({ from: 'a', to: inverter, input: 'in' });
  expect(off.room.links).toContainEqual({ from: inverter, to: 'controle-glisse', input: 'start' });
  expect(off.text).toContain('Quand « Interrupteur » est inactif : Lancer « Glissière » (animation)');
  current = roomSchema.parse(off.room);
  // A wire read back as its rule: the inverter is read through, the reader says what it reads.
  expect(ruleText(current, { from: inverter, to: 'controle-glisse', input: 'start' })).toBe('Quand « Interrupteur » est inactif : Lancer « Glissière » (animation)');
  expect(ruleText(current, { from: 'fin-arrivee', to: 'lampe', input: 'in' })).toBe('Quand « Arrivée » (cinématique) est terminée : Allumer « Lampe »');
  expect(ruleText(current, { from: 'a', to: inverter, input: 'in' })).toBe('Quand « Interrupteur » est actif : Envoyer à « Inverse · Interrupteur »');
  const next = done(applyRule(current, from, action(current, from, '@arrivee/start', true), { negate: true }));
  expect(next.made.map(entity => entity.mechanism?.type)).toEqual(['animation']);
  expect(next.room.links).toContainEqual({ from: inverter, to: 'controle-arrivee', input: 'start' });
  // What the inverter commands already is no longer proposed for « est inactif ».
  expect(ruleActions(current, from, { negate: true }).some(item => item.key === 'controle-glisse/start')).toBe(false);
  roomSchema.parse(next.room);
});

test('une entrée déjà commandée : les deux (ET), l’un ou l’autre (OU), ou à la place ; les refus sont dits', () => {
  const current = room([{ from: 'b', to: 'lampe' }]);
  const from = source(current, 'a');
  const lamp = action(current, from, 'lampe/in');
  const both = done(applyRule(current, from, lamp, { mode: 'and' }));
  expect(both.made.map(entity => [entity.label, entity.mechanism?.type, entity.backstage])).toEqual([['Second interrupteur ET Interrupteur', 'and', true]]);
  const gate = both.made[0]!.id;
  expect(both.room.links).toEqual([{ from: 'b', to: gate, input: 'a' }, { from: 'a', to: gate, input: 'b' }, { from: gate, to: 'lampe', input: 'in' }]);
  expect(both.text).toBe('Quand « Interrupteur » est actif et « Second interrupteur » est actif : Allumer « Lampe ». Une porte ET a été ajoutée en coulisses. Ctrl+Z pour revenir.');
  roomSchema.parse(both.room);
  expect(done(applyRule(current, from, lamp, { mode: 'or' })).made[0]!.mechanism?.type).toBe('or');
  const instead = done(applyRule(current, from, lamp));
  expect(instead.room.links).toEqual([{ from: 'a', to: 'lampe', input: 'in' }]);
  expect(instead.text).toBe('Quand « Interrupteur » est actif : Allumer « Lampe », à la place de « Second interrupteur ». Ctrl+Z pour revenir.');

  const same: RuleAction = { key: 'lampe/in', label: '', group: 'object', type: 'boolean', entity: 'lampe', input: 'in' };
  expect(applyRule(current, source(current, 'b'), same)).toEqual({ refusal: 'Cette règle existe déjà.' });
  expect(applyRule(current, source(current, 'somme'), same)).toEqual({ refusal: 'Cette action attend un oui/non, la source émet un nombre : passez par un comparateur.' });
  expect(applyRule(current, source(current, 'somme'), { ...same, type: 'number' }, { negate: true })).toEqual({ refusal: '« est inactif » ne vaut que pour un signal oui/non.' });
  expect(applyRule(current, from, { key: '@rien/start', label: '', group: 'animation', type: 'boolean', input: 'start', clip: 'rien' })).toEqual({ refusal: 'Cette animation n’existe plus.' });
});

test('chaque action se dit par ce qu’elle fait ; un type sans verbe garde une forme générique', () => {
  const current = room();
  const say = (label: string, type: string, input: string) => actionText(current, { label, mechanism: { type } as never }, input);
  expect([
    say('Porte nord', 'door', 'in'), say('Sortie', 'exit', 'in'), say('Tapis', 'conveyor', 'in'), say('Tapis', 'conveyor', 'reverse'), say('Tapis', 'conveyor', 'speed'),
    say('Mémoire', 'latch', 'set'), say('Mémoire', 'latch', 'reset'), say('Bras', 'articulated', 'value'),
    // Generic: a logic block receives, a number sets, a yes/no activates.
    say('Porte ET', 'and', 'b'), say('Miroir', 'mirror', 'tilt'), say('Minuterie', 'signal-timer', 'in'), say('Ascenseur', 'elevator', 'in'),
  ]).toEqual([
    'Ouvrir « Porte nord »', 'Déverrouiller « Sortie »', 'Faire tourner « Tapis »', 'Inverser le sens de « Tapis »', 'Régler la vitesse de « Tapis »',
    'Mémoriser dans « Mémoire »', 'Effacer « Mémoire »', 'Régler « Bras »',
    'Envoyer à « Porte ET » (b)', 'Régler « Miroir » (inclinaison)', 'Envoyer à « Minuterie »', 'Actionner « Ascenseur »',
  ]);
});

test('la durée entre dans la phrase : « depuis N s » attend, « pendant N s » dure, par une minuterie en coulisses', () => {
  const current = room();
  const lamp = () => action(current, source(current, 'a'), 'lampe/in');
  const waited = done(applyRule(current, source(current, 'a'), lamp(), { since: 0.2 }));
  expect(waited.text).toBe('Quand « Interrupteur » est actif depuis 0,2 s : Allumer « Lampe » (bloc ajouté en coulisses : « Depuis 0,2 s · Interrupteur »). Ctrl+Z pour revenir.');
  expect(waited.made.map(entity => entity.mechanism)).toEqual([{ type: 'signal-timer', seconds: 0.2, mode: 'hold' }]);
  let world = new World(roomSchema.parse(waited.room));
  world.force('a', true); ticks(world, 4);
  expect(world.active('lampe')).toBe(false);
  ticks(world, 4);
  expect(world.active('lampe')).toBe(true);
  // The wire that leaves the timer reads as the rule it is part of.
  const timer = waited.made[0]!.id;
  expect(ruleText(waited.room, { from: timer, to: 'lampe', input: 'in' })).toBe('Quand « Interrupteur » est actif depuis 0,2 s : Allumer « Lampe »');

  const lasting = done(applyRule(current, source(current, 'a'), lamp(), { negate: true, since: 1, during: 0.2 }));
  expect(lasting.text).toContain('Quand « Interrupteur » est inactif depuis 1 s : Allumer « Lampe » pendant 0,2 s (blocs ajoutés en coulisses : « Inverse · Interrupteur », « Depuis 1 s · Interrupteur », « Pendant 0,2 s · Interrupteur »)');
  const pulse = done(applyRule(current, source(current, 'a'), lamp(), { during: 0.2 }));
  world = new World(roomSchema.parse(pulse.room));
  world.force('a', true); ticks(world, 3);
  expect(world.active('lampe')).toBe(true);
  ticks(world, 8);
  // The switch is still on: the lamp went off by itself.
  expect(world.active('lampe')).toBe(false);
  expect(applyRule(current, source(current, 'somme'), { ...lamp(), type: 'number' }, { since: 1 })).toEqual({ refusal: '« depuis » et « pendant » ne valent que pour un signal oui/non.' });
});

test('un oui/non règle un nombre : la phrase demande deux valeurs et pose un bloc « Valeur »', () => {
  const current = room();
  const set = ruleActions(current, source(current, 'a')).find(item => item.key === 'somme/a')!;
  expect(set).toMatchObject({ label: 'Envoyer à « somme » (a) à…', type: 'number', convert: true });
  // Without the two values the rule is not written.
  expect(applyRule(current, source(current, 'a'), set)).toHaveProperty('refusal');
  const result = done(applyRule(current, source(current, 'a'), set, { value: { high: 0.8, low: 0.2 } }));
  expect(result.text).toBe('Quand « Interrupteur » est actif : Envoyer à « somme » (a) à 0,8 (sinon 0,2) (bloc ajouté en coulisses : « Valeur · somme »). Ctrl+Z pour revenir.');
  expect(result.made[0]!.mechanism).toEqual({ type: 'to-number', low: 0.2, high: 0.8 });
  const world = new World(roomSchema.parse(result.room));
  ticks(world, 1);
  expect(world.signalValue('somme')).toBeCloseTo(0.2);
  world.force('a', true); ticks(world, 1);
  expect(world.signalValue('somme')).toBeCloseTo(0.8);
  // Verbs of the blocks of v27.
  expect(actionText(current, { label: 'Total', mechanism: { type: 'count', min: 0, max: 9, wrap: false } }, 'up')).toBe('Compter +1 dans « Total »');
  expect(actionText(current, { label: 'Mémoire', mechanism: { type: 'latch', initial: false } }, 'toggle')).toBe('Inverser « Mémoire »');
});
