// Complexe, lots ZUX (docs/126): each AI has a dialogue; Bleu's question leads to Gris or Rouge.
import { expect, test } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { roomSchema } from '../src/content/room-migrations';
import { aiCastIds } from '../src/content/ai-cast';

test('Complexe ZUX : chaque IA a au moins un dialogue, et chacun est lancé par Orchestrer', () => {
  const room = complexeValidesRoom();
  expect(roomSchema.safeParse(room).success).toBe(true);
  expect(room.entities.length).toBeLessThanOrEqual(250);
  for (const who of aiCastIds) expect((room.dialogues ?? []).some(item => (item.who ?? 'zia') === who), who).toBe(true);
  for (const id of ['bleu-apaise', 'gris-piste', 'rouge-grogne']) {
    expect((room.reactions ?? []).some(reaction => reaction.do.some(step => step.do === 'dialogue' && step.dialogue === id)), id).toBe(true);
  }
});

test('Complexe ZUX : Rouge se fâche, Bleu pose sa question, « Oui » passe la main à Gris', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  settle(world, 20);
  world.zia.setMood('roux', 'sulky', undefined);
  settle(world, 8);
  expect(world.zia.moodOf('noir')).toBe('angry');
  settle(world, 8);
  expect(world.zia.state.posts.some(post => post.who === 'bleu' && post.text?.includes('Doucement'))).toBe(true);
  // Her question on the phone: « Oui » hands over to Gris, who asks the player to type.
  const question = world.zia.state.posts.find(post => post.who === 'bleu' && post.text === 'Tu aides Gris à chercher ?');
  expect(question).toBeDefined();
  expect(world.apply({ type: 'zia-answer', seq: question!.seq, choice: 0 })).toBe(true);
  settle(world, 6);
  expect(world.zia.state.posts.some(post => post.who === 'gris' && post.text === 'Où as-tu vu une caisse vide ?')).toBe(true);
});
