import { expect, test } from 'vitest';
import { aiCastIds } from '../src/content/ai-cast';
import { CAST_LINES, castLines } from '../src/content/cast-lines';
import { ziaIntents } from '../src/content/zia';
import { ziaOwnLines, ziaSays } from '../src/content/zia-lines';

test('IA-5 : chaque IA de la distribution a ses phrases pour chaque sens, sans doublon', () => {
  for (const who of aiCastIds.filter(id => id !== 'zia')) {
    for (const intent of ziaIntents) {
      const lines = CAST_LINES[who as keyof typeof CAST_LINES][intent];
      for (const tone of [lines.warm, lines.teasing ?? [], lines.low ?? []]) {
        expect(new Set(tone).size).toBe(tone.length);
        for (const line of tone) expect(line.length).toBeLessThanOrEqual(200);
      }
      expect(lines.warm.length).toBeGreaterThan(0);
      if (intent === 'direction') for (const line of lines.warm) expect(line).toContain('{dir}');
    }
  }
});

test('IA-5 : une réplique type prend la voix de qui parle ; ZIA garde les siennes, celles de l’auteur valent pour toutes', () => {
  const zia = ziaSays('yes', 'neutral', 3)!.text;
  expect(ziaOwnLines('yes')).toContain(zia);
  const chef = ziaSays('yes', 'neutral', 3, undefined, undefined, 'noir')!.text;
  expect(CAST_LINES.noir.yes.warm).toContain(chef);
  // A tone she lacks takes her calm lines.
  expect(castLines('bleu', 'wait', 'teasing')).toEqual(CAST_LINES.bleu.wait.warm);
  expect(castLines('zia', 'yes', 'warm')).toBeUndefined();
  expect(ziaSays('direction', 'neutral', 1, undefined, 'left', 'roux')!.text).toMatch(/à gauche/);
  const own = [{ id: 'yes', label: 'Oui', lines: ['Oui du niveau.'] }];
  expect(ziaSays('yes', 'neutral', 0, own, undefined, 'gris')!.text).toBe('Oui du niveau.');
});

test('Complexe IA-5 : Gris et Bleu saluent avec leurs propres mots', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct, settle } = await import('./complexe-kit');
  const world = new World(direct());
  for (let t = 0; t < 30 * 34; t++) world.step(0, 0, 1 / 30);
  settle(world);
  const gris = world.zia.state.posts.find(post => post.who === 'gris');
  const bleu = world.zia.state.posts.filter(post => post.who === 'bleu').at(-1);
  expect(Object.values(CAST_LINES.gris.hello).flat()).toContain(gris?.text);
  expect(Object.values(CAST_LINES.bleu.chat).flat()).toContain(bleu?.text);
});
