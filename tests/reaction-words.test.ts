import { expect, test } from 'vitest';
import { roomSchema, type Room } from '../src/content/room';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import { commandableInputs, freshId, objectActions, objectTriggers, reactionSentence, reactionWarnings, stepText, toId } from '../src/content/reaction-words';
import { reactionsLabRoom } from '../src/content/reactions-lab';
import { labObjectives, withLabObjectives } from '../src/content/sandbox-objectives';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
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
  expect(objectTriggers(find('s')).map(item => item.label)).toEqual(['est actionné', 'passe à oui', 'passe à non', 'est à oui depuis…']);
  expect(objectTriggers(find('p')).map(item => item.label)).toEqual(['détecte', 'ne détecte plus', 'détecte depuis…']);
  expect(objectActions(room, find('d')).map(item => item.label)).toEqual(['Ouvrir', 'Fermer', 'Basculer', 'Donner une impulsion']);
  const wired = base({}, [{ from: 's', to: 'd' }]);
  expect(commandableInputs(wired, wired.entities.find(item => item.id === 'd')!)).toEqual([]);
});

test('identifiants : un nom devient un identifiant libre', () => {
  expect(toId('Coupure de courant !')).toBe('coupure-de-courant');
  expect(toId('3 appuis')).toBe('r-3-appuis');
  expect(freshId('Ouvrir la porte', ['ouvrir-la-porte', 'ouvrir-la-porte-2'])).toBe('ouvrir-la-porte-3');
});

test('modèles : chacun écrit des réactions valides avec les objets de la salle, la sélection d’abord', () => {
  const room = base();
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
