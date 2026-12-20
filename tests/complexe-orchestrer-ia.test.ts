import { expect, test } from 'vitest';
import { reactionsSchema, termHolds, type TermReader } from '../src/content/reactions';
import { stepText, termText, triggerText } from '../src/content/reaction-words';
import { complexeRoom } from '../src/content/maps/complexe';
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
  const { direct, settle } = await import('./complexe-kit');
  const room = direct();
  expect(roomSchema.safeParse(complexeRoom()).success).toBe(true);
  expect(room.entities.length).toBeLessThan(250);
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
  const { direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 1);
  world.zia.setMood('roux', 'sulky', undefined);
  settle(world, 8);
  expect(world.zia.state.posts.some(post => post.who === 'bleu' && post.text?.includes('Laisse-lui'))).toBe(true);
  expect(world.zia.moodOf('noir')).not.toBe('angry');
});
