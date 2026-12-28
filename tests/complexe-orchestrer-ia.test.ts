import { expect, test } from 'vitest';
import { reactionsSchema, termHolds, type TermReader } from '../src/content/reactions';
import { stepText, termText, triggerText } from '../src/content/reaction-words';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { roomSchema } from '../src/content/room-migrations';

test('ORCH-IA : une action, une condition et un déclencheur nomment l’IA concernée', () => {
  const [reaction] = reactionsSchema.parse([{ id: 'a', label: 'A', when: [{ on: 'mood-becomes', who: 'roux', mood: 'sulky' }],
    if: { mode: 'all', terms: [{ ziaMood: 'proud', is: true, who: 'noir' }] },
    do: [{ do: 'zia', who: 'bleu', text: 'Salut', mood: 'happy' }, { do: 'zia', who: 'gris', mood: 'sleepy' }, { do: 'zia', say: 'hello' }] }]);
  const room = { entities: [], reactions: [reaction] } as never;
  expect(triggerText(room, reaction!.when[0]!)).toBe('Roux devient vexée');
  expect(termText(room, reaction!.if!.terms[0]!)).toBe('Rouge est fière');
  expect(stepText(room, reaction!.do[0]!)).toBe('Bleu écrit « Salut » (joyeuse)');
  expect(stepText(room, reaction!.do[1]!)).toBe('Gris change d’humeur (fatiguée)');
  expect(stepText(room, reaction!.do[2]!)).toBe('ZIA dit de quoi saluer');
  // Without `who`, still ZIA's mood (old levels unchanged).
  const read = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined,
    ziaMood: (who = 'zia') => (who === 'noir' ? 'proud' : 'neutral') } as TermReader;
  expect(termHolds({ ziaMood: 'proud', is: true, who: 'noir' }, read)).toBe(true);
  expect(termHolds({ ziaMood: 'proud', is: true }, read)).toBe(false);
});

test('Complexe ORCH-IA : Roux vexée, Gris le remarque et Rouge (fière) la recadre', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const room = direct();
  expect(roomSchema.safeParse(complexeValidesRoom()).success).toBe(true);
  expect(room.entities.length).toBeLessThanOrEqual(260);
  const world = new World(room);
  settle(world, 20); // Rouge s'est présentée, fière.
  expect(world.zia.moodOf('noir')).toBe('proud');
  expect(world.zia.state.posts.some(post => post.who === 'gris' && post.text?.includes('Roux boude'))).toBe(false);
  world.zia.setMood('roux', 'sulky', undefined);
  settle(world, 8);
  expect(world.zia.state.posts.some(post => post.who === 'gris' && post.text?.includes('Roux boude'))).toBe(true);
  expect(world.zia.state.posts.some(post => post.who === 'noir' && post.text?.includes('on ne boude pas'))).toBe(true);
  expect(world.zia.moodOf('noir')).toBe('angry');
  // Once only.
  world.zia.setMood('roux', 'happy', undefined);
  settle(world, 1);
  world.zia.setMood('roux', 'sulky', undefined);
  settle(world, 8);
  expect(world.zia.state.posts.filter(post => post.who === 'gris' && post.text?.includes('Roux boude'))).toHaveLength(1);
});

test('ORCH-IA : sans Rouge fière, c’est Bleu qui apaise', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 1);
  world.zia.setMood('roux', 'sulky', undefined);
  settle(world, 8);
  expect(world.zia.state.posts.some(post => post.who === 'bleu' && post.text?.includes('Laisse-lui'))).toBe(true);
  expect(world.zia.moodOf('noir')).not.toBe('angry');
});

test('ORCH-IA-2 : affection et mots entendus de chaque IA, lus en clair', () => {
  const [reaction] = reactionsSchema.parse([{ id: 'a', label: 'A', when: [{ on: 'affection-reaches', who: 'roux', compare: 'at-least', value: 60 }],
    if: { mode: 'all', terms: [{ ziaHeard: '#merci', compare: 'at-least', value: 1, who: 'bleu' }, { ziaAffection: 'at-most', value: 40, who: 'noir' }] },
    do: [{ do: 'zia', who: 'gris', text: 'Hm', affection: -10 }] }]);
  const room = { entities: [], reactions: [reaction] } as never;
  expect(triggerText(room, reaction!.when[0]!)).toBe('l’affection de Roux vaut au moins 60');
  expect(termText(room, reaction!.if!.terms[0]!)).toMatch(/^Bleu a entendu .* au moins 1 fois$/);
  expect(termText(room, reaction!.if!.terms[1]!)).toBe('l’affection de Rouge vaut au plus 40');
  expect(stepText(room, reaction!.do[0]!)).toBe('Gris écrit « Hm » (affection −10)');
});

test('Complexe ORCH-IA-2 : deux « merci » à Roux, elle t’adore ; Bleu répond selon ce qu’elle a entendu', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 1);
  world.zia.setNetwork(3);
  expect(world.apply({ type: 'zia-type', text: 'merci', to: 'roux' })).toBe(true);
  settle(world, 1);
  expect(world.zia.state.posts.some(post => post.who === 'roux' && post.text?.includes('préféré'))).toBe(false);
  expect(world.apply({ type: 'zia-type', text: 'merci beaucoup', to: 'roux' })).toBe(true);
  settle(world, 7);
  expect(world.zia.affectionOf('roux')).toBeGreaterThanOrEqual(60);
  expect(world.zia.state.posts.some(post => post.who === 'roux' && post.text?.includes('préféré'))).toBe(true);
  expect(world.zia.state.posts.some(post => post.who === 'bleu' && post.text?.includes('même pas dit merci'))).toBe(true);
});
