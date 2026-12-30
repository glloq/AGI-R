import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import type { Step } from '../src/content/reactions';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import {
  commandableInputs, conditionText, freshId, objectActions, objectRoles, objectTriggers, reactionSentence, reactionsCommanding, reactionsOf, reactionWarnings, sentenceParts, stepFamily, stepText, toId, triggerFamily, triggerText,
} from '../src/content/reaction-words';
import { reactionsLabRoom } from './fixtures/scenes/reactions-lab';
import { labObjectives, withLabObjectives } from './fixtures/scenes/sandbox-objectives';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const lamp = (id: string, x: number) => ({ id, label: `Lampe ${x}`, position: [x, 0.5, 3], size: [0.1, 0.1, 0.1], color: '#888888', solid: false, mechanism: { type: 'lamp' } });
const plate = (id: string, x: number) => ({ id, label: `Plaque ${id}`, position: [x, 0.02, -1], size: [0.5, 0.04, 0.5], color: '#888888', solid: false, mechanism: { type: 'plate' } });
const base = (more: Record<string, unknown> = {}, links: unknown[] = []): Room =>
  roomSchema.parse({ ...animatedRoom({ entities: [toggle('s'), door('d'), plate('p', 2), plate('q', 3)], links }), ...more });

test('phrases : la fiche se relit telle qu’elle est écrite', () => {
  const room = base({ memories: [{ id: 'n', label: 'Appuis', kind: 'counter', max: 3 }] });
  const sentence = reactionSentence(room, {
    id: 'r', label: 'R', rerun: 'ignore', once: true,
    when: [{ on: 'activated', entity: 's' }, { on: 'turns-on', entity: 'p' }],
    if: { mode: 'all', terms: [{ entity: 'q', is: true }, { memory: 'n', compare: 'at-least', value: 2 }] },
    do: [{ do: 'set', entity: 'd', input: 'in', value: true }, { do: 'wait', seconds: 1.5 },
      { do: 'repeat', times: 2, steps: [{ do: 'sound', cue: 'click' }] }, { do: 'add-memory', memory: 'n', value: -1 }],
  });
  expect(sentence).toBe('Quand on actionne « s », ou quand « Plaque p » détecte, seulement si « Plaque q » détecte et « Appuis » vaut au moins 2 (une seule fois par partie) : '
    + 'Ouvrir « Porte », Attendre 1,5 s, Répéter 2 fois { Jouer le son « clic » }, Retirer 1 à « Appuis ».');
  expect(stepText(room, { do: 'set', entity: 'd', input: 'in', value: false })).toBe('Fermer « Porte »');
});

test('choix : un interrupteur s’actionne, une plaque détecte ; une entrée reliée n’est plus proposée', () => {
  const room = base();
  const find = (id: string) => room.entities.find(item => item.id === id)!;
  expect(objectTriggers(find('s')).map(item => item.label)).toEqual(['est actionné', 's’active', 'se désactive', 'est en marche depuis…']);
  expect(objectTriggers(find('p')).map(item => item.label)).toEqual(['détecte', 'ne détecte plus', 'détecte depuis…']);
  expect(objectActions(room, find('d')).map(item => item.label)).toEqual(['Ouvrir', 'Fermer', 'Basculer', 'Donner une impulsion']);
  const wired = base({}, [{ from: 's', to: 'd' }]);
  expect(commandableInputs(wired, wired.entities.find(item => item.id === 'd')!)).toEqual([]);
});

test('zone : la phrase dit où entre R-01, pas ce que la zone détecte', () => {
  const zone = (id: string, label: string, mechanism: Record<string, unknown> = {}) => ({ id, label, position: [2, 0.5, 2], size: [1, 1, 1], color: '#888888', solid: false, mechanism: { type: 'zone', ...mechanism } });
  const room = base({ entities: [zone('z', 'Pièce · Cuisine'), zone('y', 'Quai'), zone('v', 'Garage', { vehicle: 'any' })] });
  const said = (trigger: Parameters<typeof triggerText>[1]) => triggerText(room, trigger);
  expect(said({ on: 'turns-on', entity: 'z' })).toBe('R-01 entre dans « Cuisine »');
  expect(said({ on: 'turns-off', entity: 'y' })).toBe('R-01 sort de « Quai »');
  expect(said({ on: 'held', entity: 'y', seconds: 2 })).toBe('R-01 reste dans « Quai » depuis 2 s');
  expect(said({ on: 'turns-on', entity: 'v' })).toBe('« Garage » détecte');
  expect(conditionText(room, { mode: 'all', terms: [{ entity: 'z', is: false }] })).toBe('R-01 n’est pas dans « Cuisine »');
  expect(objectTriggers(room.entities[0]!).map(item => item.label)).toEqual(['voit R-01 entrer', 'voit R-01 sortir', 'voit R-01 depuis…']);
});

test('identifiants : un nom devient un identifiant libre', () => {
  expect(toId('Coupure de courant !')).toBe('coupure-de-courant');
  expect(toId('3 appuis')).toBe('r-3-appuis');
  expect(freshId('Ouvrir la porte', ['ouvrir-la-porte', 'ouvrir-la-porte-2'])).toBe('ouvrir-la-porte-3');
});

test('modèles : chacun écrit des réactions valides avec les objets de la salle, la sélection d’abord', () => {
  const room = base({ entities: [...base().entities, ...['s2', 's3', 's4'].map(id => ({ ...toggle(id), label: id })), ...[1, 2, 3, 4].map(k => lamp(`l${k}`, k)),
    { id: 'slime', label: 'Slime', position: [2, 0.35, 2], size: [0.7, 0.7, 0.7], color: '#ef1b17', solid: true, slime: { temper: 'hunter' } }, { id: 'clerk', label: 'CLERK', position: [-2, 0.5, 2], size: [1, 1, 0.6], color: '#888888', solid: true, mechanism: { type: 'clerk' } }] });
  for (const model of reactionModels) {
    const result = applyModel(room, model, ['q']);
    expect('refusal' in result ? result.refusal : '', model.id).toBe('');
    if ('refusal' in result) continue;
    expect(roomSchema.safeParse(result.room).success, model.id).toBe(true);
  }
  const plates = applyModel(room, reactionModels.find(model => model.id === 'two-plates')!, ['q']);
  expect('room' in plates && plates.reactions[0]!.when.map(trigger => 'entity' in trigger && trigger.entity)).toEqual(['q', 'p']);
  // Nothing to command: the model says what is missing.
  const bare = roomSchema.parse(animatedRoom({ entities: [toggle('s')], links: [] }));
  expect(applyModel(bare, reactionModels[0]!)).toEqual({ refusal: expect.stringContaining('un objet à commander') });
});

test('modèle « Deux plaques ensemble » joué : la porte s’ouvre avec les deux, se ferme avec une', () => {
  const made = applyModel(base(), reactionModels.find(model => model.id === 'two-plates')!);
  if ('refusal' in made) throw new Error(made.refusal);
  const world = new World(roomSchema.parse(made.room));
  world.force('p', true);
  ticks(world, 2);
  expect(world.signalValue('d')).toBe(false);
  world.force('q', true);
  ticks(world, 2);
  expect(world.signalValue('d')).toBe(true);
  world.force('p', false);
  ticks(world, 2);
  expect(world.signalValue('d')).toBe(false);
});

test('modèle « Trois boutons dans l’ordre » joué : une erreur fait recommencer, le bon ordre ouvre', () => {
  const room = base({ entities: [...base().entities, toggle('s2'), toggle('s3')] });
  const made = applyModel(room, reactionModels.find(model => model.id === 'in-order')!);
  if ('refusal' in made) throw new Error(made.refusal);
  const order = made.reactions.map(item => (item.when[0] as { entity: string }).entity);
  expect(new Set(order).size).toBe(3);
  const world = new World(roomSchema.parse(made.room));
  const press = (rank: number) => {
    const entity = world.room.entities.find(item => item.id === order[rank - 1])!;
    world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
    expect(world.apply({ type: 'interact', entity: entity.id })).toBe(true);
    ticks(world, 3);
    return world.signalValue('d');
  };
  expect([1, 3, 2, 3].map(press)).toEqual([false, false, false, false]);
  expect([1, 2, 3].map(press)).toEqual([false, false, true]);
  // Solved: a button pressed again closes nothing.
  expect(press(2)).toBe(true);
});

test('à vérifier : boucle sans attente, message jamais attendu, mémoire jamais lue', () => {
  const room = base({
    memories: [{ id: 'm', label: 'Oubliée', kind: 'flag' }],
    reactions: [{ id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [{ do: 'send', message: 'x' }, { do: 'repeat', times: 'forever', steps: [{ do: 'sound', cue: 'click' }] }] }],
  });
  expect(reactionWarnings(room).map(item => item.text)).toEqual([
    '« R » : « Répéter sans fin » sans attente s’arrêtera aussitôt. Ajoutez « Attendre » dans la boucle.',
    'Le message « x » est envoyé, mais aucune réaction ne l’attend.',
    'La mémoire « Oubliée » n’est lue par aucune réaction ni aucun objectif.',
  ]);
});

test('scène « reactions » : jouée jusqu’à ses objectifs, sans fil ni bloc en coulisses', () => {
  const scene = reactionsLabRoom();
  expect(scene.links).toEqual([]);
  expect(scene.entities.some(item => item.backstage)).toBe(false);
  const world = new World(roomSchema.parse(withLabObjectives('reactions', scene)));
  expect(labObjectives('reactions')?.steps).toHaveLength(4);
  const press = (id: string) => {
    const entity = world.room.entities.find(item => item.id === id)!;
    const before = [...world.player];
    world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
    expect(world.apply({ type: 'interact', entity: id })).toBe(true);
    world.player.splice(0, 3, ...before);
  };
  ticks(world, 2);
  expect(world.announcements()[0]?.message).toContain('Réactions');
  press('hall-switch');
  ticks(world, 40);
  expect(world.signalValue('hall-door')).toBe(true);
  ticks(world, 120);
  expect(world.signalValue('hall-door')).toBe(false);
  for (let index = 0; index < 3; index++) { press('count-switch'); ticks(world, 3); }
  expect(world.signalValue('presses')).toBe(3);
  expect(world.signalValue('three-lamp')).toBe(true);
  world.force('alarm-plate', true);
  ticks(world, 3);
  expect(world.signalValue('alarm-raised')).toBe(true);
  expect(world.objectiveProgress).toEqual({ proven: [0, 1, 2, 3], complete: true });
});

test('atelier : familles des déclencheurs et des actions, rôles d’un objet, maîtres d’une entrée, noms d’une phrase', () => {
  expect(triggerFamily({ on: 'activated', entity: 's' })).toBe('object');
  expect(triggerFamily({ on: 'memory-changes', memory: 'n' })).toBe('memory');
  expect(triggerFamily({ on: 'every', seconds: 1 })).toBe('time');
  expect(triggerFamily({ on: 'message', message: 'm' })).toBe('message');
  expect(triggerFamily({ on: 'objectives-done' })).toBe('level');
  const steps: Step[] = [
    { do: 'toggle', entity: 'd', input: 'in' }, { do: 'wait-until', until: { mode: 'all', terms: [{ entity: 'p', is: true }] } }, { do: 'toggle-memory', memory: 'n' },
    { do: 'rewind', clip: 'c' }, { do: 'sound', cue: 'click' }, { do: 'say', text: 'x', seconds: 1 }, { do: 'send', message: 'm' }, { do: 'stop-reaction' },
    { do: 'repeat', times: 2, steps: [{ do: 'wait', seconds: 1 }] },
  ];
  expect(steps.map(step => stepFamily(step))).toEqual(['object', 'time', 'memory', 'clip', 'sound', 'say', 'send', 'control', 'control']);

  const room = base({
    reactions: [
      { id: 'a', label: 'A', rerun: 'ignore', when: [{ on: 'activated', entity: 's' }], if: { mode: 'all', terms: [{ entity: 'p', is: true }] },
        do: [{ do: 'if', if: { mode: 'all', terms: [{ entity: 'q', is: true }] }, then: [{ do: 'set', entity: 'd', input: 'in', value: true }] }] },
      { id: 'b', label: 'B', rerun: 'ignore', when: [{ on: 'turns-on', entity: 'p' }], do: [{ do: 'wait', seconds: 1 }] },
    ],
  });
  const [a, b] = room.reactions!;
  expect([...objectRoles(a!, 's')]).toEqual(['trigger']);
  expect([...objectRoles(a!, 'p')]).toEqual(['condition']);
  // A condition inside « Si » counts, and so does an action inside it.
  expect([...objectRoles(a!, 'q')]).toEqual(['condition']);
  expect([...objectRoles(a!, 'd')]).toEqual(['action']);
  expect(objectRoles(b!, 'd').size).toBe(0);
  expect(reactionsOf(room, 'p').map(({ reaction, roles }) => [reaction.id, [...roles]])).toEqual([['a', ['condition']], ['b', ['trigger']]]);
  expect(reactionsCommanding(room, 'd', 'in').map(item => item.id)).toEqual(['a']);
  expect(reactionsCommanding(room, 's', 'in')).toEqual([]);

  // The parts of a sentence give it back unchanged; the names are cut out.
  const sentence = reactionSentence(room, a!);
  const parts = sentenceParts(sentence);
  expect(parts.map(part => part.text).join('')).toBe(sentence);
  expect(parts.flatMap(part => (part.name ? [part.name] : []))).toEqual(['s', 'Plaque p', 'Plaque q', 'Porte']);
  expect(sentenceParts('sans nom')).toEqual([{ text: 'sans nom' }]);
});

test('à vérifier : un message envoyé par une réponse à ZIA, ou ailleurs que dans une réaction, n’est pas signalé', () => {
  const room = base({ reactions: [
    { id: 'ask', label: 'Question', when: [{ on: 'level-starts' }], do: [{ do: 'zia', text: 'Prêt ?', choices: [{ label: 'Oui', send: 'oui' }] }] },
    { id: 'yes', label: 'Oui', when: [{ on: 'message', message: 'oui' }], do: [{ do: 'sound', cue: 'click' }] },
    { id: 'word', label: 'Mot', when: [{ on: 'message', message: 'photo' }], do: [{ do: 'sound', cue: 'click' }] },
  ] });
  expect(reactionWarnings(room).map(item => item.text)).toEqual(['« Mot » attend le message « photo », que rien n’envoie.']);
  expect(reactionWarnings(room, () => new Set(['photo']))).toEqual([]);
});
