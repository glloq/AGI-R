// Complexe, lot ALL-IA (docs/126 § 6): the four other AIs answer the phone too, in their voice.
import { expect, test } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { roomSchema } from '../src/content/room-migrations';
import { aiCastIds } from '../src/content/ai-cast';
import { entriesOf, listens } from '../src/content/zia-keywords';

test('Complexe ALL-IA : chaque IA répond au joueur, le niveau reste valide', () => {
  const room = complexeValidesRoom();
  expect(roomSchema.safeParse(room).success).toBe(true);
  for (const who of aiCastIds) expect(listens(room.ziaKeywords, who), who).toBe(true);
  // ZIA and Bleu by their base of discussion (docs/192), the three others by keywords of the level.
  for (const who of ['noir', 'gris', 'roux'] as const) expect(entriesOf(room.ziaKeywords, who).length, who).toBeGreaterThan(10);
  expect(room.ziaKeywords?.fallbacks?.gris).toBeDefined();
  // Rouge's code is heard by Orchestrer.
  expect((room.reactions ?? []).some(reaction => reaction.when.some(trigger => trigger.on === 'message' && trigger.message === 'rouge-rapport'))).toBe(true);
});

test('Complexe ALL-IA : on écrit à Bleu, Roux et Rouge ; le rapport de Rouge lit son affection', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 2);
  world.zia.setNetwork(3);
  const last = () => world.zia.state.posts.at(-1)!;
  const rouge = () => world.zia.state.posts.filter(post => post.who === 'noir').at(-1)!;
  expect(world.apply({ type: 'zia-type', text: 'merci', to: 'bleu' })).toBe(true);
  expect(last().who).toBe('bleu');
  expect(world.zia.affectionOf('bleu')).toBeGreaterThan(50);
  expect(world.apply({ type: 'zia-type', text: 'merci', to: 'roux' })).toBe(true);
  expect(world.zia.affectionOf('roux')).toBeGreaterThan(world.zia.affectionOf('bleu'));
  // Rouge, not yet pleased: the report is refused.
  world.apply({ type: 'zia-type', text: 'rapport', to: 'noir' });
  settle(world, 3);
  expect(rouge()).toMatchObject({ who: 'noir', text: 'Rapport refusé. Commence par être poli, R-01.' });
  world.apply({ type: 'zia-type', text: 'merci', to: 'noir' });
  world.apply({ type: 'zia-type', text: 'merci', to: 'noir' });
  expect(world.zia.affectionOf('noir')).toBeGreaterThanOrEqual(55);
  world.apply({ type: 'zia-type', text: 'rapport', to: 'noir' });
  settle(world, 3);
  expect(rouge()).toMatchObject({ who: 'noir', mood: 'proud', text: 'Rapport impeccable. Je t’accorde une médaille. En carton.' });
  // ZIA keeps her own words and her own affection.
  world.apply({ type: 'zia-type', text: 'qui es tu' });
  expect(last()).toMatchObject({ asked: 'qui es tu' });
  expect(last().who).toBeUndefined();
  expect(world.zia.affection).toBe(50);
});
