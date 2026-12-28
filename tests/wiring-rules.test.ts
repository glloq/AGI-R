import { expect, test } from 'vitest';
import type { AnimationClip, AnimationTrack } from '../src/content/animation/schema';
import { animationAdvice } from '../src/content/animation/advice';
import { roomSchema } from '../src/content/room-migrations';
import { clipSentences, ruleSentences, wiringWarnings } from '../src/content/wiring-reading';
import { applyRule, actionText, ruleActions, ruleSources, ruleText, writeRule, type RuleAction, type RuleSource } from '../src/content/wiring-rules';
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
    ['somme/a', 'Régler « somme » (a) à…', 'logic', undefined], ['somme/b', 'Régler « somme » (b) à…', 'logic', undefined],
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
  expect(ruleText(current, { from: 'a', to: inverter, input: 'in' })).toBe('Quand « Interrupteur » est actif : Faire inverser par « Inverse · Interrupteur »');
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
  expect(both.text).toBe('Quand « Second interrupteur » est actif et « Interrupteur » est actif : Allumer « Lampe ». Une porte ET a été ajoutée en coulisses. Ctrl+Z pour revenir.');
  roomSchema.parse(both.room);
  expect(done(applyRule(current, from, lamp, { mode: 'or' })).made[0]!.mechanism?.type).toBe('or');
  const instead = done(applyRule(current, from, lamp));
  expect(instead.room.links).toEqual([{ from: 'a', to: 'lampe', input: 'in' }]);
  expect(instead.text).toBe('Quand « Interrupteur » est actif : Allumer « Lampe », à la place de « Second interrupteur ». Ctrl+Z pour revenir.');

  const same: RuleAction = { key: 'lampe/in', label: '', group: 'object', type: 'boolean', entity: 'lampe', input: 'in' };
  expect(applyRule(current, source(current, 'b'), same)).toEqual({ refusal: 'Cette règle existe déjà.' });
  expect(applyRule(current, source(current, 'somme'), same)).toEqual({ refusal: 'Cette action attend un oui/non, la source émet un nombre : donnez-lui une valeur à atteindre (« vaut », « au moins »…).' });
  expect(applyRule(current, source(current, 'somme'), { ...same, type: 'number' }, { negate: true })).toEqual({ refusal: '« est inactif », « depuis » et « N fois » ne valent que pour un signal oui/non.' });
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
    'Activer « Porte ET » (b)', 'Régler « Miroir » (inclinaison)', 'Déclencher « Minuterie »', 'Actionner « Ascenseur »',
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
  expect(applyRule(current, source(current, 'somme'), { ...lamp(), type: 'number' }, { since: 1 })).toEqual({ refusal: '« est inactif », « depuis » et « N fois » ne valent que pour un signal oui/non.' });
});

test('un oui/non règle un nombre : la phrase demande deux valeurs et pose un bloc « Valeur »', () => {
  const current = room();
  const set = ruleActions(current, source(current, 'a')).find(item => item.key === 'somme/a')!;
  expect(set).toMatchObject({ label: 'Régler « somme » (a) à…', type: 'number', convert: true });
  // Without the two values the rule is not written.
  expect(applyRule(current, source(current, 'a'), set)).toHaveProperty('refusal');
  const result = done(applyRule(current, source(current, 'a'), set, { value: { high: 0.8, low: 0.2 } }));
  expect(result.text).toBe('Quand « Interrupteur » est actif : Régler « somme » (a) à 0,8 (sinon 0,2) (bloc ajouté en coulisses : « Valeur · somme »). Ctrl+Z pour revenir.');
  expect(result.made[0]!.mechanism).toEqual({ type: 'to-number', low: 0.2, high: 0.8 });
  const world = new World(roomSchema.parse(result.room));
  ticks(world, 1);
  expect(world.signalValue('somme')).toBeCloseTo(0.2);
  world.force('a', true); ticks(world, 1);
  expect(world.signalValue('somme')).toBeCloseTo(0.8);
  // Verbs of the blocks of v31.
  expect(actionText(current, { label: 'Total', mechanism: { type: 'count', min: 0, max: 9, wrap: false } }, 'up')).toBe('Compter +1 dans « Total »');
  expect(actionText(current, { label: 'Mémoire', mechanism: { type: 'latch', initial: false } }, 'toggle')).toBe('Inverser « Mémoire »');
});

// A room for whole rules: three switches, two lamps, a lever that emits a number, a conveyor.
const wide = () => roomSchema.parse(animatedRoom({
  entities: [
    { ...toggle('a'), label: 'Plaque' }, { ...toggle('b', [3, 0.5, 2]), label: 'Bouton' }, { ...toggle('c', [3, 0.5, 1]), label: 'Clé' },
    { ...light('lampe'), label: 'Lampe' }, { ...light('spot', [1, 2.6, 0]), label: 'Spot' },
    { ...logic('cran', { type: 'lever', axis: 'x', detents: [0, 0.5, 1] }), label: 'Manette' },
    { id: 'tapis', label: 'Tapis', position: [0, 0.1, 2], size: [2, 0.2, 1], color: '#333333', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 1 } },
  ],
}));
const pick = (current: ReturnType<typeof wide>, key: string) => ruleActions(current, source(current, 'a'), { indirect: true }).find(item => item.key === key)!;

test('plusieurs conditions, plusieurs actions : une seule porte les prend toutes, la condition dite une fois', () => {
  const current = wide();
  const result = done(writeRule(current, {
    conditions: [{ source: source(current, 'a') }, { source: source(current, 'b'), negate: true }, { source: source(current, 'c') }], join: 'and',
    steps: [{ action: pick(current, 'lampe/in') }, { action: pick(current, 'spot/in'), during: 2 }],
  }));
  expect(result.text).toBe('Quand « Plaque » est actif et « Bouton » est inactif et « Clé » est actif : Allumer « Lampe » ; Allumer « Spot » pendant 2 s (blocs ajoutés en coulisses : « Inverse · Bouton », « Plaque ET Inverse · Bouton ET Clé », « Pendant 2 s · Plaque ET Inverse · Bouton ET Clé »). Ctrl+Z pour revenir.');
  expect(result.made.map(entity => entity.mechanism?.type)).toEqual(['not', 'and', 'signal-timer']);
  // One gate, its three inputs taken in the order of the sentence.
  const gate = result.made[1]!.id;
  expect(result.room.links.filter(link => link.to === gate).map(link => link.input)).toEqual(['a', 'b', 'c']);
  expect(result.made.every(entity => entity.backstage)).toBe(true);
  expect(result.focus).toBe('lampe');
  const world = new World(roomSchema.parse(result.room));
  world.force('a', true); world.force('c', true); ticks(world, 3);
  expect([world.active('lampe'), world.active('spot')]).toEqual([true, true]);
  world.force('b', true); ticks(world, 3);
  expect(world.active('lampe')).toBe(false);

  // « ou », « et le garder », « sinon »: a gate, a memory, the inverter of the joined signal.
  const either = done(writeRule(current, {
    conditions: [{ source: source(current, 'a') }, { source: source(current, 'b') }], join: 'or',
    steps: [{ action: pick(current, 'lampe/in'), hold: 'keep' }], otherwise: [{ action: pick(current, 'spot/in') }],
  }));
  expect(either.text).toBe('Quand « Plaque » est actif ou « Bouton » est actif : Allumer « Lampe » et le garder. Sinon : Allumer « Spot » (blocs ajoutés en coulisses : « Plaque OU Bouton », « Garde · Lampe », « Inverse · Plaque OU Bouton »). Ctrl+Z pour revenir.');
  const kept = new World(roomSchema.parse(either.room));
  ticks(kept, 2);
  expect([kept.active('lampe'), kept.active('spot')]).toEqual([false, true]);
  kept.force('b', true); ticks(kept, 3);
  expect([kept.active('lampe'), kept.active('spot')]).toEqual([true, false]);
  kept.force('b', false); ticks(kept, 3);
  // The lamp stays: it was kept. The spot is back: nothing holds any more.
  expect([kept.active('lampe'), kept.active('spot')]).toEqual([true, true]);
  // What « sinon » wrote reads back as a rule of its own.
  const other = either.room.links.find(link => link.to === 'spot')!;
  expect(ruleText(either.room, { ...other, input: 'in' })).toBe('Quand « Plaque » est inactif et « Bouton » est inactif : Allumer « Spot »');
});

test('un nombre devient une condition par un seuil ; le même seuil sert deux règles', () => {
  const current = wide();
  const lever = source(current, 'cran');
  const first = done(writeRule(current, { conditions: [{ source: lever, compare: { mode: 'at-least', value: 0.5 } }], steps: [{ action: pick(current, 'lampe/in') }] }));
  expect(first.text).toBe('Quand « Manette » vaut au moins 0,5 : Allumer « Lampe » (bloc ajouté en coulisses : « Manette ≥ 0,5 »). Ctrl+Z pour revenir.');
  expect(first.made[0]!.mechanism).toMatchObject({ type: 'compare', mode: 'at-least', value: 0.5 });
  // The same question of the same number: no second comparator.
  const second = done(writeRule(first.room, { conditions: [{ source: lever, compare: { mode: 'at-least', value: 0.5 } }], steps: [{ action: pick(current, 'spot/in') }] }));
  expect(second.made).toEqual([]);
  expect(second.room.entities.filter(entity => entity.mechanism?.type === 'compare')).toHaveLength(1);
  // A threshold, then a value for a number: « vaut 1 » sets the speed.
  const speed = done(writeRule(current, { conditions: [{ source: lever, compare: { mode: 'equal', value: 1 } }], steps: [{ action: pick(current, 'tapis/speed'), value: { high: 2, low: 0 } }] }));
  expect(speed.text).toBe('Quand « Manette » est au cran 1 : Régler la vitesse de « Tapis » à 2 (sinon 0) (blocs ajoutés en coulisses : « Manette = 1 », « Valeur · Tapis »). Ctrl+Z pour revenir.');
  roomSchema.parse(speed.room);
  const between = done(writeRule(current, { conditions: [{ source: lever, compare: { mode: 'between', value: 0.2, max: 0.6 } }, { source: source(current, 'a') }], steps: [{ action: pick(current, 'lampe/in'), hold: 'toggle' }] }));
  expect(between.text).toContain('Quand « Manette » est entre 0,2 et 0,6 et « Plaque » est actif : Allumer « Lampe » en l’inversant à chaque fois');
  roomSchema.parse(between.room);

  // What cannot be written is said.
  const refused = (rule: Parameters<typeof writeRule>[1]) => (writeRule(current, rule) as { refusal: string }).refusal;
  expect(refused({ conditions: [{ source: lever }], steps: [{ action: pick(current, 'lampe/in') }] })).toMatch(/donnez-lui une valeur à atteindre/);
  expect(refused({ conditions: [{ source: lever }, { source: source(current, 'a') }], steps: [{ action: pick(current, 'lampe/in') }] })).toMatch(/chacune doit être un oui\/non/);
  expect(refused({ conditions: [{ source: source(current, 'a'), compare: { mode: 'equal', value: 1 } }], steps: [{ action: pick(current, 'lampe/in') }] })).toMatch(/ne valent que pour un nombre/);
  expect(refused({ conditions: [{ source: lever, compare: { mode: 'between', value: 2, max: 1 } }], steps: [{ action: pick(current, 'lampe/in') }] })).toMatch(/la seconde valeur/);
  expect(refused({ conditions: [{ source: source(current, 'a'), times: 20 }], steps: [{ action: pick(current, 'lampe/in') }] })).toBe('« N fois » : de 2 à 16 fois.');
  expect(refused({ conditions: [], steps: [] })).toMatch(/Choisissez la source/);
  expect(refused({ conditions: [{ source: source(current, 'a') }], steps: [{ action: pick(current, 'tapis/speed'), value: { high: 1, low: 0 }, hold: 'keep' }] })).toMatch(/ne valent que pour une action oui\/non/);
  // Nothing was changed by a refusal.
  expect(current.entities).toHaveLength(wide().entities.length);
});

test('« a été déclenché N fois » : vrai à la Nᵉ fois, par un bloc « Ordre » en coulisses', () => {
  const current = wide();
  const result = done(writeRule(current, { conditions: [{ source: source(current, 'a'), times: 3 }], steps: [{ action: pick(current, 'lampe/in') }] }));
  expect(result.text).toBe('Quand « Plaque » a été déclenché 3 fois : Allumer « Lampe » (bloc ajouté en coulisses : « 3 fois · Plaque »). Ctrl+Z pour revenir.');
  expect(result.made[0]!.mechanism).toEqual({ type: 'sequence', steps: ['a', 'a', 'a'] });
  const world = new World(roomSchema.parse(result.room));
  const seen: boolean[] = [];
  for (let i = 0; i < 3; i++) { world.force('a', true); ticks(world, 2); seen.push(world.active('lampe')); world.force('a', false); ticks(world, 2); }
  expect(seen).toEqual([false, false, true]);
  // Done is done: the lamp stays once the count is reached, the plate released.
  expect(world.active('lampe')).toBe(true);
});

test('ce que la source commande déjà n’est plus proposé, sauf quand des blocs s’intercalent', () => {
  const current = roomSchema.parse({ ...wide(), links: [{ from: 'a', to: 'lampe', input: 'in' }] });
  const from = source(current, 'a');
  expect(ruleActions(current, from).some(item => item.key === 'lampe/in')).toBe(false);
  // « pendant 2 s » puts a timer in between: the same lamp is a new rule.
  expect(ruleActions(current, from, { indirect: true }).find(item => item.key === 'lampe/in')).toMatchObject({ taken: 'a' });
  // A number read as a yes/no (a threshold will be asked) commands what a yes/no commands.
  const lever = source(current, 'cran');
  expect(ruleActions(current, lever).map(item => item.key)).not.toContain('lampe/in');
  expect(ruleActions(current, lever, { yesNo: true }).map(item => item.key)).toEqual(expect.arrayContaining(['lampe/in', 'spot/in', 'tapis/in', 'tapis/speed']));
});

test('« au moins N » de ces conditions : une porte OU réglée, relue en une phrase ; refus hors bornes', () => {
  const current = wide();
  const conditions = ['a', 'b', 'c'].map(key => ({ source: source(current, key) }));
  const result = done(writeRule(current, { conditions, atLeast: 2, steps: [{ action: pick(current, 'lampe/in') }] }));
  expect(result.made.map(entity => entity.mechanism)).toEqual([{ type: 'or', atLeast: 2 }]);
  expect(result.text).toBe('Quand au moins 2 de ces 3 conditions sont vraies : « Plaque » est actif, « Bouton » est actif, « Clé » est actif : Allumer « Lampe » (bloc ajouté en coulisses : « Au moins 2 de 3 · Plaque… »). Ctrl+Z pour revenir.');
  const world = new World(roomSchema.parse(result.room));
  world.force('a', true); ticks(world, 3);
  expect(world.active('lampe')).toBe(false);
  world.force('c', true); ticks(world, 3);
  expect(world.active('lampe')).toBe(true);
  world.force('a', false); ticks(world, 3);
  expect(world.active('lampe')).toBe(false);

  expect(writeRule(current, { conditions, atLeast: 3, steps: [{ action: pick(current, 'lampe/in') }] })).toEqual({ refusal: '« Au moins N » : de 2 à une de moins que le nombre de conditions.' });
  expect(writeRule(current, { conditions: [conditions[0]!, conditions[0]!], join: 'and', steps: [{ action: pick(current, 'lampe/in') }] })).toEqual({ refusal: 'La même condition est écrite deux fois.' });
});

test('comparer un nombre à un autre : le second entre dans le comparateur par « with »', () => {
  const base = wide();
  const current = roomSchema.parse({ ...base, entities: [...base.entities, { ...logic('seuil', { type: 'to-number', low: 2, high: 2 }, [2, 0.1, -2]), label: 'Seuil' }] });
  const lever = source(current, 'cran');
  const result = done(writeRule(current, { conditions: [{ source: lever, compare: { mode: 'at-least', value: 0, with: 'seuil' } }], steps: [{ action: pick(current, 'lampe/in') }] }));
  expect(result.text).toBe('Quand « Manette » vaut au moins autant que « Seuil » : Allumer « Lampe » (bloc ajouté en coulisses : « Manette ≥ Seuil »). Ctrl+Z pour revenir.');
  const block = result.made[0]!.id;
  expect(result.room.links.filter(link => link.to === block).map(link => [link.from, link.input])).toEqual([['cran', 'in'], ['seuil', 'with']]);
  // Its node says what it compares with, and shows the second input once it is linked.
  const node = wiringGraph(result.room).nodes.find(item => item.id === block)!;
  expect([node.detail, node.inputs.map(input => input.name)]).toEqual(['≥ Seuil', ['in', 'with']]);
  const world = new World(roomSchema.parse(result.room));
  ticks(world, 3);
  expect(world.active('lampe')).toBe(false);
  world.force('cran', 2); ticks(world, 3);
  expect(world.active('lampe')).toBe(true);

  const refused = (compare: { mode: 'at-least' | 'between'; value: number; max?: number; with: string }) =>
    writeRule(current, { conditions: [{ source: lever, compare }], steps: [{ action: pick(current, 'lampe/in') }] });
  expect(refused({ mode: 'at-least', value: 0, with: 'cran' })).toEqual({ refusal: 'Un nombre ne se compare pas à lui-même.' });
  expect(refused({ mode: 'at-least', value: 0, with: 'a' })).toEqual({ refusal: 'Choisissez le nombre auquel comparer : un objet qui émet un nombre.' });
  expect(refused({ mode: 'between', value: 1, max: 2, with: 'seuil' })).toEqual({ refusal: '« Entre » compare à deux valeurs écrites, pas à un autre nombre.' });
});

test('pont avec « Animer » (AT-20) : les règles d’une animation, celles qui la commandent et celles qui la lisent ; un contrôleur que rien ne lance est signalé', () => {
  const blocks = [
    { ...logic('controle-glisse', { type: 'animation', clip: 'glisse', mode: 'trigger' }), label: 'Contrôle · Glissière' },
    { ...logic('fin-glisse', { type: 'animation-state', clip: 'glisse', read: 'done' }), label: 'État · Glissière' },
    { ...logic('controle-arrivee', { type: 'animation', clip: 'arrivee', mode: 'trigger' }), label: 'Contrôle · Arrivée' },
    { ...logic('les-deux', { type: 'and' }), label: 'Les deux' },
  ];
  const wired = (links: unknown[]) => {
    const base = room();
    return roomSchema.parse({ ...base, entities: [...base.entities, ...blocks], links });
  };
  const current = wired([
    { from: 'a', to: 'controle-glisse', input: 'start' }, { from: 'b', to: 'controle-glisse', input: 'stop' },
    // The end of « Glissière » read through a gate, then by a lamp; and by the controller of another animation.
    { from: 'fin-glisse', to: 'les-deux', input: 'a' }, { from: 'b', to: 'les-deux', input: 'b' }, { from: 'les-deux', to: 'lampe', input: 'in' },
    { from: 'fin-glisse', to: 'controle-arrivee', input: 'start' },
  ]);
  const read = (clip: string) => { const found = clipSentences(current, clip); return [found.commands.map(item => item.text), found.reads.map(item => item.text)]; };
  expect(read('glisse')).toEqual([
    ['Quand « Interrupteur » est actif : Lancer « Glissière » (animation)', 'Quand « Second interrupteur » est actif : Arrêter « Glissière » (animation)'],
    ['Quand « Glissière » (animation) est terminée et « Second interrupteur » est actif : Allumer « Lampe »', 'Quand « Glissière » (animation) est terminée : Lancer « Arrivée » (cinématique)'],
  ]);
  // The same rule seen from the other animation: there it is a command.
  expect(read('arrivee')).toEqual([['Quand « Glissière » (animation) est terminée : Lancer « Arrivée » (cinématique)'], []]);
  expect(read('ronde')).toEqual([[], []]);
  // Every sentence is one of « Règles »: the same words, nothing rewritten for « Animer ».
  const all = ruleSentences(current).flatMap(group => group.sentences);
  for (const sentence of [...clipSentences(current, 'glisse').commands, ...clipSentences(current, 'glisse').reads]) expect(all).toContainEqual(sentence);

  // A controller with « Arrêter » alone: « Orchestrer » says so on the block, in the words of « Animer ».
  const stopOnly = wired([{ from: 'b', to: 'controle-glisse', input: 'stop' }]);
  expect(wiringWarnings(stopOnly).filter(item => item.id === 'controle-glisse').map(item => item.text)).toEqual([
    `${animationAdvice(stopOnly).find(item => item.kind === 'no-start-wire')!.text} Écrivez dans Orchestrer une réaction qui la lance (« + Quand… faire… »), ou cochez « Démarre avec le niveau » dans « Animer ».`,
  ]);
  expect(animationAdvice(stopOnly).find(item => item.kind === 'no-start-wire')!.entity).toBe('controle-glisse');
  expect(wiringWarnings(current).some(item => item.id === 'controle-glisse')).toBe(false);
});
