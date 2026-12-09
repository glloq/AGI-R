import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { reactionCauses } from '../src/apps/why-reactions';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const door = { id: 'd', label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } };

test('« Pourquoi ? » à travers les réactions : la réaction, l’action et l’instant qui ont commandé l’objet', () => {
  const room = roomSchema.parse({
    ...animatedRoom({ entities: [toggle('s'), door], links: [] }),
    reactions: [{ id: 'r', label: 'Sas', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'set', entity: 'd', input: 'in', value: true }, { do: 'wait', seconds: 2 }, { do: 'set', entity: 'd', input: 'in', value: false }] }],
  });
  const world = new World(room);
  world.reactions!.trace(true);
  ticks(world, 3);
  expect(reactionCauses(world, 'd')).toEqual(['Commandé par la réaction « Sas » ; aucune de leurs actions ne l’a encore commandé depuis la première question.']);
  // Un objet que rien ne commande par réaction : rien à dire ici.
  expect(reactionCauses(world, 's')).toEqual([]);
  // Le joueur, au pied de l'interrupteur, l'actionne.
  const player = [...world.player];
  world.player.splice(0, 3, 3, 0, 3.45);
  world.apply({ type: 'interact', entity: 's' });
  world.player.splice(0, 3, ...player);
  ticks(world, 3);
  const [first, running] = reactionCauses(world, 'd');
  expect(first).toMatch(/^Commandé à \d+,\d s par la réaction « Sas » : Ouvrir « Porte »\.$/);
  expect(running).toBe('En cours : « Sas ».');
  ticks(world, 70);
  expect(reactionCauses(world, 'd')).toEqual([expect.stringMatching(/par la réaction « Sas » : Fermer « Porte »\.$/)]);
});
