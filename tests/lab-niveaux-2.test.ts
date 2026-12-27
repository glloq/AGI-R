import { expect, it } from 'vitest';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import { puzzleObjects, swapInPuzzle, withoutPuzzle } from '../src/content/reaction-retarget';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

// docs/200, lot 2: the timed run and the Simon of level 2, written by a model instead of by hand.

const door = (id: string) => ({ id, label: id, position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const zone = (id: string, x: number, more: object = {}) => ({ id, label: id, position: [x, 0.5, -2], size: [0.6, 1, 0.6], color: '#88cc88', solid: false, mechanism: { type: 'zone', ...more } });
const lamp = (id: string, x: number) => ({ id, label: id, position: [x, 1, 3], size: [0.1, 0.1, 0.1], color: '#ffffff', solid: false, mechanism: { type: 'lamp' } });
const write = (entities: unknown[], id: string, preferred: string[] = [], from?: Room) => {
  const made = applyModel(from ?? roomSchema.parse(animatedRoom({ entities, links: [] })) as Room, reactionModels.find(model => model.id === id)!, preferred);
  if ('refusal' in made) throw Error(made.refusal);
  return roomSchema.parse(made.room) as Room;
};
const seconds = (world: World, count: number) => ticks(world, Math.round(count * 30));
const memory = (world: World, label: string) => world.signalValue(world.room.memories!.find(item => item.label === label || item.label.startsWith(`${label} `))!.id);
const step = (world: World, label: string) => { const found = world.room.memories!.find(item => item.label === label)!; return found.kind === 'steps' ? found.values[Number(world.signalValue(found.id)) - 1] : undefined; };

const track = [zone('trou', 0.2, { pit: true }), zone('depart', 1), zone('arrivee', 3), door('porte')];

it('course chronométrée : gagnée à temps, la porte s’ouvre', () => {
  const world = new World(write(track, 'timed-run', ['depart']));
  seconds(world, 1);
  world.force('depart', true); seconds(world, 3);
  expect(step(world, 'Course')).toBe('en course');
  expect(world.countdowns()).toEqual([expect.objectContaining({ label: 'Temps restant', tenths: false })]);
  world.force('depart', false); seconds(world, 10);
  expect(Number(memory(world, 'Temps restant'))).toBeLessThan(12);
  world.force('arrivee', true); seconds(world, 1);
  expect(step(world, 'Course')).toBe('gagnée');
  // Won: the time leaves the screen.
  expect(world.countdowns()).toEqual([]);
  expect(world.signalValue('porte')).toBe(true);
});

it('course chronométrée : faux départ, temps écoulé, puis un nouvel essai', () => {
  const world = new World(write(track, 'timed-run', ['depart']));
  world.force('depart', true); seconds(world, 0.5);
  world.force('depart', false); seconds(world, 3);
  expect(step(world, 'Course')).toBe('attente');
  world.force('depart', true); seconds(world, 3);
  world.force('depart', false); seconds(world, 21);
  expect(step(world, 'Course')).toBe('attente');
  expect(world.countdowns()).toEqual([]);
  world.force('arrivee', true); seconds(world, 1);
  expect(world.signalValue('porte')).toBe(false);
  world.force('arrivee', false); world.force('depart', true); seconds(world, 3);
  expect(step(world, 'Course')).toBe('en course');
});

const buttons = [0, 1, 2, 3];
const machine = [...buttons.map(k => ({ ...toggle(`bouton-${k}`, [k * 0.3 - 0.45, 0.35, -0.55]), mechanism: { type: 'timed-button', seconds: 0.4 } })), ...[3, 1, 0, 2].map(k => lamp(`lampe-${k}`, k * 0.3 - 0.45)), door('porte')];
const press = (world: World, id: string) => { world.player.splice(0, 3, world.room.entities.find(item => item.id === id)!.position[0], 0, -0.1); world.heading = 0; expect(world.interact(id), id).toBe(true); seconds(world, 0.2); };
const sequence = (world: World) => buttons.map(k => Number(memory(world, `Simon : touche ${k + 1} de la suite`)) - 1);

it('Simon : chaque lampe va avec le bouton le plus proche ; la suite refaite quatre fois ouvre la porte', () => {
  const room = write(machine, 'simon', ['bouton-0']);
  const world = new World(room);
  for (const k of buttons) expect(room.reactions!.find(item => item.label === `Bloc Simon : lampe ${k + 1}`)!.do[0]).toMatchObject({ entity: `lampe-${k}` });
  seconds(world, 0.5);
  press(world, 'bouton-0');
  seconds(world, 4);
  for (const length of [2, 3, 4]) {
    expect(memory(world, 'Simon : longueur')).toBe(length);
    expect(step(world, 'Simon')).toBe('écoute');
    for (const key of sequence(world).slice(0, length)) press(world, `bouton-${key}`);
    seconds(world, 7);
  }
  expect(step(world, 'Simon')).toBe('gagné');
  expect(world.signalValue('porte')).toBe(true);
});

it('Simon : une erreur remontre la même suite, sans rien perdre d’autre', () => {
  const world = new World(write(machine, 'simon', ['bouton-0']));
  seconds(world, 0.5); press(world, 'bouton-0'); seconds(world, 4);
  const before = sequence(world);
  press(world, `bouton-${(before[0]! + 1) % 4}`);
  seconds(world, 5);
  expect(sequence(world)).toEqual(before);
  expect(step(world, 'Simon')).toBe('écoute');
  expect(memory(world, 'Simon : touches justes')).toBe(0);
});

it('énigme : un objet changé l’est dans toutes ses réactions ; déjà dedans, les deux s’échangent', () => {
  const room = write([...track, zone('ailleurs', -2)], 'timed-run', ['depart']);
  const objects = puzzleObjects(room, 'Course');
  expect(objects.map(item => item.id).sort()).toEqual(['arrivee', 'depart', 'porte']);
  expect(objects.find(item => item.id === 'depart')!.options.map(item => item.id)).toContain('ailleurs');
  const moved = roomSchema.parse(swapInPuzzle(room, 'Course', 'depart', 'ailleurs'));
  expect(JSON.stringify(moved.reactions)).not.toContain('"depart"');
  const traded = swapInPuzzle(room, 'Course', 'depart', 'arrivee');
  expect(traded.reactions![0]!.when).toEqual([{ on: 'turns-on', entity: 'arrivee' }]);
  expect(traded.reactions!.at(-1)!.when).toEqual([{ on: 'turns-on', entity: 'depart' }]);
});

it('un modèle écrit deux fois fait deux énigmes', () => {
  const once = write([...track, zone('d2', -1), zone('a2', -2), door('porte-2')], 'timed-run', ['depart']);
  const twice = write([], 'timed-run', ['d2'], once);
  expect([...new Set(twice.reactions!.map(item => item.group))]).toEqual(['Course', 'Course 2']);
});

it('une énigme se retire d’un coup, avec les mémoires qu’elle est seule à employer', () => {
  const room = write(machine, 'simon', ['bouton-0']);
  const more = { ...room, memories: [...room.memories!, { id: 'autre', label: 'Autre', kind: 'flag' as const, initial: false }] };
  const gone = withoutPuzzle(more, 'Simon');
  expect('room' in gone && [gone.room.reactions, gone.room.memories!.map(item => item.id)]).toEqual([[], ['autre']]);
  const called = { ...room, reactions: [...room.reactions!, { id: 'x', label: 'Autre énigme', when: [], do: [{ do: 'call' as const, reaction: 'simon-montre' }], rerun: 'ignore' as const }] };
  expect(withoutPuzzle(called, 'Simon')).toEqual({ refusal: expect.stringContaining('Autre énigme') });
  expect(room.memories!.some(item => item.id === 'simon-etat')).toBe(true);
});

it('énigme : le repère où une caisse revient se change comme ses autres objets', () => {
  const base = write([...track, zone('ailleurs', -2)], 'timed-run', ['depart']);
  const back = { id: 'retour', label: 'Retour', group: 'Caisse', when: [{ on: 'turns-on' as const, entity: 'depart' }], do: [{ do: 'place-block' as const, entity: 'porte', at: 'arrivee' }], rerun: 'ignore' as const };
  const room = { ...base, reactions: [...base.reactions!, back] };
  expect(puzzleObjects(room, 'Caisse').map(item => item.id)).toContain('arrivee');
  expect(swapInPuzzle(room, 'Caisse', 'arrivee', 'ailleurs').reactions!.at(-1)!.do).toEqual([{ do: 'place-block', entity: 'porte', at: 'ailleurs' }]);
});
