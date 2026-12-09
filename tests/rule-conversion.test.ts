import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { ruleConversion } from '../src/content/rule-conversion';
import { World } from '../src/runtime/world';
import { animatedRoom, logic, ticks, toggle } from './animation-helpers';

// Salles écrites ici (les scènes du Lab ne servent pas de fixtures) : ce que la phrase du câblage pose.
const plate = (id: string, x: number) => ({ id, label: `Plaque ${id}`, position: [x, 0.02, -1], size: [0.5, 0.04, 0.5], color: '#888888', solid: false, mechanism: { type: 'plate' } });
const door = (id: string, label: string, x: number) => ({ id, label, position: [x, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const lamp = (id: string, label: string, x: number) => ({ id, label, position: [x, 1.1, -3.5], size: [0.16, 0.14, 0.16], color: '#f2c14e', solid: false, mechanism: { type: 'lamp' } });
const hidden = (entity: ReturnType<typeof logic>) => ({ ...entity, backstage: true });
const blocksRoom = (): Room => roomSchema.parse(animatedRoom({
  entities: [plate('pulse-plate', -2), door('pulse-door', 'Porte temporisée', -2), hidden(logic('open-4s', { type: 'signal-timer', seconds: 4, mode: 'pulse' })),
    plate('flip-plate', 0), lamp('flip-lamp', 'Voyant à bascule', 0), hidden(logic('flip', { type: 'latch' })),
    toggle('a'), toggle('b'), lamp('three-lamp', 'Voyant « deux »', 2), hidden(logic('both', { type: 'and' }))],
  links: [{ from: 'pulse-plate', to: 'open-4s', input: 'in' }, { from: 'open-4s', to: 'pulse-door', input: 'in' },
    { from: 'flip-plate', to: 'flip', input: 'toggle' }, { from: 'flip', to: 'flip-lamp', input: 'in' },
    { from: 'a', to: 'both', input: 'a' }, { from: 'b', to: 'both', input: 'b' }, { from: 'both', to: 'three-lamp', input: 'in' }],
}));
const made = (id: string, label: string, mechanism: unknown) => ({ id, label, position: [0.3, 0.065, 1.9], size: [0.15, 0.13, 0.15], color: '#d8a45f', solid: false, backstage: true, mechanism });
const output = (channel: string, label: string, keys: [number, boolean][]) => ({ id: `signal-${channel}`, label, type: 'signal', channel, kind: 'boolean', keys: keys.map(([t, v]) => ({ t, v })) });
/** Deux suites d'actions telles que « Quand… alors une suite » les écrit (ADR 0077). */
const stackRoom = (): Room => roomSchema.parse(animatedRoom({
  entities: [toggle('hall-switch'), lamp('hall-lamp', 'Voyant du sas', -2), door('hall-door', 'Porte du sas', -1),
    toggle('beacon-switch', [2, 0.5, 2]), lamp('beacon', 'Balise', 1), hidden(logic('turns', { type: 'count', min: 0, max: 9, wrap: false })),
    made('or-1', 'Sas · sortie 1', { type: 'animation-state', clip: 'sas', read: 'channel', channel: 'sortie-1' }),
    made('or-2', 'Sas · sortie 2', { type: 'animation-state', clip: 'sas', read: 'channel', channel: 'sortie-2' }),
    made('controle-sas', 'Contrôle · Sas', { type: 'animation', clip: 'sas', mode: 'trigger' }),
    made('or-3', 'Clignotant · sortie 1', { type: 'animation-state', clip: 'clignotant', read: 'channel', channel: 'sortie-1' }),
    made('or-4', 'Clignotant · sortie 2', { type: 'animation-state', clip: 'clignotant', read: 'channel', channel: 'sortie-2' }),
    made('controle-clignotant', 'Contrôle · Clignotant', { type: 'animation', clip: 'clignotant', mode: 'trigger' })],
  links: [{ from: 'or-1', to: 'hall-lamp', input: 'in' }, { from: 'or-2', to: 'hall-door', input: 'in' }, { from: 'hall-switch', to: 'controle-sas', input: 'start' },
    { from: 'or-3', to: 'beacon', input: 'in' }, { from: 'or-4', to: 'turns', input: 'up' }, { from: 'beacon-switch', to: 'controle-clignotant', input: 'start' }],
  animations: { clips: [
    { id: 'sas', label: 'Sas', duration: 4.5, end: 'hold', tracks: [output('sortie-1', 'Voyant du sas', [[0, true], [4.5, false]]), output('sortie-2', 'Porte du sas', [[0, false], [1, true], [4, false]])] },
    { id: 'clignotant', label: 'Clignotant', duration: 0.8, loop: 'loop', repeat: 3, end: 'hold', tracks: [output('sortie-1', 'Balise', [[0, true], [0.4, false]]), output('sortie-2', 'Tours', [[0, false], [0.4, true], [0.6, false]])] },
  ] },
}));

const converted = (room: Room, edge: { to: string; input: string }) => {
  const result = ruleConversion(room, edge);
  if ('refusal' in result) throw new Error(result.refusal);
  return { ...result, room: roomSchema.parse(result.room) };
};
const press = (world: World, id: string) => { world.force(id, true); ticks(world, 2); world.force(id, false); ticks(world, 2); };

test('convertir : « pendant 4 s » et « en l’inversant » deviennent des réactions qui jouent pareil', () => {
  const room = blocksRoom();
  // La porte temporisée : « Ouvrir … pendant 4 s ».
  const pulse = converted(room, { to: 'pulse-door', input: 'in' });
  expect(pulse.reaction.when).toEqual([{ on: 'turns-on', entity: 'pulse-plate' }]);
  expect(pulse.reaction.do.map(step => step.do)).toEqual(['set', 'wait', 'set']);
  expect(pulse.reaction.rerun).toBe('restart');
  expect(pulse.room.links.some(link => link.to === 'pulse-door')).toBe(false);
  expect(pulse.room.entities.some(entity => entity.id === 'open-4s')).toBe(false);
  const world = new World(pulse.room);
  ticks(world, 2);
  world.force('pulse-plate', true); ticks(world, 3);
  expect(world.signalValue('pulse-door')).toBe(true);
  ticks(world, 110);
  expect(world.signalValue('pulse-door')).toBe(true);
  ticks(world, 15);
  expect(world.signalValue('pulse-door')).toBe(false);
  // Le voyant à bascule : « en l’inversant à chaque fois ».
  const flip = converted(room, { to: 'flip-lamp', input: 'in' });
  expect(flip.reaction.do).toEqual([{ do: 'toggle', entity: 'flip-lamp', input: 'in' }]);
  const played = new World(flip.room);
  ticks(played, 2);
  press(played, 'flip-plate'); ticks(played, 2);
  expect(played.signalValue('flip-lamp')).toBe(true);
  press(played, 'flip-plate'); ticks(played, 2);
  expect(played.signalValue('flip-lamp')).toBe(false);
});

test('convertir : une règle « tant que » ou un calcul est refusé, avec la raison', () => {
  const room = blocksRoom();
  const three = ruleConversion(room, { to: 'three-lamp', input: 'in' });
  expect(three).toEqual({ refusal: expect.stringContaining('tant que') });
  expect(ruleConversion(room, { to: 'nothing', input: 'in' })).toEqual({ refusal: 'Cette règle n’existe plus.' });
});

test('convertir : une suite d’actions devient une réaction, le contrôleur et ses lecteurs partent', () => {
  const room = stackRoom();
  const sas = converted(room, { to: 'controle-sas', input: 'start' });
  expect(sas.reaction.label).toBe('Sas');
  expect(sas.reaction.when).toEqual([{ on: 'turns-on', entity: 'hall-switch' }]);
  expect(sas.reaction.do.map(step => step.do)).toContain('wait');
  expect(sas.room.animations?.clips.some(clip => clip.id === 'sas') ?? false).toBe(false);
  for (const id of ['controle-sas', 'or-1', 'or-2']) expect(sas.room.entities.some(entity => entity.id === id)).toBe(false);
  // Même jeu : le voyant, une seconde, la porte, trois secondes, la porte fermée, le voyant éteint.
  const world = new World(sas.room);
  ticks(world, 2);
  world.force('hall-switch', true); ticks(world, 3);
  expect([world.signalValue('hall-lamp'), world.signalValue('hall-door')]).toEqual([true, false]);
  ticks(world, 33);
  expect(world.signalValue('hall-door')).toBe(true);
  ticks(world, 95);
  expect([world.signalValue('hall-lamp'), world.signalValue('hall-door')]).toEqual([true, false]);
  ticks(world, 10);
  expect([world.signalValue('hall-lamp'), world.signalValue('hall-door')]).toEqual([false, false]);
  // Le clignotant compte ses tours dans un bloc logique : la suite reste une suite.
  expect(ruleConversion(room, { to: 'controle-clignotant', input: 'start' })).toEqual({ refusal: expect.stringContaining('bloc logique') });
});
