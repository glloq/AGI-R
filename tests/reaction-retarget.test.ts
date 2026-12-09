import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { retargetChoices, retargetReaction } from '../src/content/reaction-retarget';
import { animatedRoom, toggle } from './animation-helpers';

const door = (id: string, label: string) => ({ id, label, position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const room = (): Room => roomSchema.parse({
  ...animatedRoom({ entities: [toggle('s'), toggle('t'), door('a', 'Porte A'), door('b', 'Porte B')], links: [] }),
  reactions: [{ id: 'r', label: 'Ouvrir Porte A', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'wait', seconds: 1 }, { do: 'repeat', times: 2, steps: [{ do: 'toggle', entity: 'a', input: 'in' }] }] }],
});

test('copier une logique : chaque objet de la réaction peut devenir un objet du même genre', () => {
  const current = room();
  const reaction = current.reactions![0]!;
  const choices = retargetChoices(current, reaction);
  expect(choices.find(choice => choice.id === 'a')?.options.map(option => option.id)).toEqual(['a', 'b']);
  expect(choices.find(choice => choice.id === 's')?.options.map(option => option.id)).toEqual(['s', 't']);
  const made = retargetReaction(current, reaction, new Map([['a', 'b'], ['s', 't']]));
  if ('refusal' in made) throw new Error(made.refusal);
  expect(made.reaction.label).toBe('Ouvrir Porte B');
  expect(made.reaction.id).not.toBe('r');
  expect(made.reaction.when).toEqual([{ on: 'activated', entity: 't' }]);
  expect(JSON.stringify(made.reaction.do)).toContain('"entity":"b"');
  expect(JSON.stringify(made.reaction.do)).not.toContain('"entity":"a"');
  // La salle avec la copie reste valide ; l'original ne bouge pas.
  const saved = roomSchema.parse({ ...current, reactions: [...current.reactions!, made.reaction] });
  expect(saved.reactions![0]).toEqual(reaction);
});

test('copier une logique : refus dits (rien de changé, genre différent)', () => {
  const current = room();
  const reaction = current.reactions![0]!;
  expect(retargetReaction(current, reaction, new Map())).toEqual({ refusal: expect.stringContaining('au moins un autre objet') });
  expect(retargetReaction(current, reaction, new Map([['a', 's']]))).toEqual({ refusal: expect.stringContaining('même genre') });
});
