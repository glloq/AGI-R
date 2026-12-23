// Lot ALL-IA (docs/126 § 6, greg 2026-12-20) : chaque IA de la distribution a son affection, ses
// mots-clés et sa conversation au téléphone, comme ZIA, dans sa voix.
import { describe, expect, it } from 'vitest';
import { Zia } from '../src/runtime/zia';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';
import { entriesOf, ziaKeywordsSchema, type ZiaKeywords } from '../src/content/zia-keywords';
import { answerTyped, CAST_FALLBACKS } from '../src/content/zia-answers';
import { CAST_VOICES, commonKeywordsOf } from '../src/content/cast-keywords';
import { COMMON_KEYWORDS } from '../src/content/zia-answers';
import { termHolds, termSchema } from '../src/content/reactions';
import { aiCastIds } from '../src/content/ai-cast';
import { conditionText } from '../src/content/reaction-words';

const robot = [0, 0, 0] as const;
const keywords: ZiaKeywords = {
  entries: [
    { id: 'merci', words: ['merci'], text: 'De rien (ZIA).', affection: 5 },
    { id: 'bleu-merci', words: ['merci'], text: 'De rien (Bleu).', affection: 10, mood: 'happy', who: 'bleu' },
    { id: 'bleu-insulte', words: ['nul'], text: 'Hé !', affection: -20, who: 'bleu', send: 'bleu-vexe' },
  ],
};

describe('ALL-IA : chaque IA répond au téléphone et a son affection', () => {
  it('le schéma garde `who` et `fallbacks`, facultatifs', () => {
    expect(ziaKeywordsSchema.parse({ ...keywords, fallbacks: { roux: 'Hein ?' } }).fallbacks?.roux).toBe('Hein ?');
    expect(() => ziaKeywordsSchema.parse({ entries: [{ id: 'a', words: ['x'], text: 'y', who: 'zia' }] })).toThrow();
    expect(entriesOf(keywords, 'bleu').map(entry => entry.id)).toEqual(['bleu-merci', 'bleu-insulte']);
    expect(entriesOf(keywords).map(entry => entry.id)).toEqual(['merci']);
  });

  it('le joueur écrit à Bleu : ses mots, son affection, son humeur, son message', () => {
    const zia = new Zia(undefined, []);
    zia.setNetwork(3);
    expect(zia.type('merci', 1, robot, keywords, undefined, 'bleu')).toBe('');
    const post = zia.state.posts.at(-1)!;
    expect(post.who).toBe('bleu');
    expect(post.text).toBe('De rien (Bleu).');
    expect(zia.affectionOf('bleu')).toBe(60);
    expect(zia.affection).toBe(50);
    expect(zia.moodOf('bleu')).toBe('happy');
    expect(zia.heard('bleu-merci', 'bleu')).toBe(1);
    expect(zia.heard('bleu-merci')).toBe(0);
    expect(zia.type('t es nul', 2, robot, keywords, undefined, 'bleu')).toBe('bleu-vexe');
    expect(zia.affectionOf('bleu')).toBe(40);
    // ZIA garde ses propres mots.
    zia.type('merci', 3, robot, keywords);
    expect(zia.state.posts.at(-1)).toMatchObject({ text: 'De rien (ZIA).' });
    expect(zia.state.posts.at(-1)!.who).toBeUndefined();
    expect(zia.affection).toBe(55);
    // Rien ne correspond : la phrase par défaut de Gris, dans sa voix.
    zia.type('bonjour', 4, robot, keywords, undefined, 'gris');
    expect(zia.state.posts.at(-1)).toMatchObject({ who: 'gris', text: CAST_FALLBACKS.gris });
    // L'état se sauve et se recharge.
    const saved = zia.snapshot()!;
    expect(saved.affections).toEqual({ bleu: 40 });
    expect(worldSnapshotSchema.shape.zia.parse(saved)).toBeTruthy();
    const again = new Zia(undefined, []);
    again.restore(saved);
    expect(again.affectionOf('bleu')).toBe(40);
    expect(again.heard('bleu-insulte', 'bleu')).toBe(1);
  });

  it('un message ou un nœud Humeur change l’affection de l’IA qui parle', () => {
    const zia = new Zia(undefined, []);
    zia.setNetwork(3);
    zia.post({ do: 'zia', text: 'Bien joué.', who: 'noir', affection: 20 }, 1, robot);
    expect(zia.affectionOf('noir')).toBe(70);
    expect(zia.affection).toBe(50);
    zia.setMood('roux', 'sulky', -30);
    expect(zia.affectionOf('roux')).toBe(20);
    expect(zia.moodOf('roux')).toBe('sulky');
  });

  it('la condition « Affection de <IA> » lit la bonne IA', () => {
    const term = termSchema.parse({ ziaAffection: 'at-least', value: 60, who: 'bleu' });
    const read = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined, ziaAffection: (who?: string) => (who === 'bleu' ? 70 : 10) };
    expect(termHolds(term, read)).toBe(true);
    expect(termHolds({ ziaAffection: 'at-least', value: 60 }, read)).toBe(false);
    expect(conditionText({ entities: [] } as never, { mode: 'all', terms: [term] })).toContain('Bleu');
  });

  it('la personnalité de base existe dans la voix de chaque IA, ids uniques et valides', () => {
    expect(commonKeywordsOf('zia')).toBe(COMMON_KEYWORDS);
    const all = aiCastIds.flatMap(who => commonKeywordsOf(who));
    expect(new Set(all.map(entry => entry.id)).size).toBe(all.length);
    for (const who of aiCastIds) {
      if (who === 'zia') continue;
      const mine = commonKeywordsOf(who);
      expect(mine.every(entry => entry.who === who && entry.id.startsWith(`${who}-`))).toBe(true);
      expect(mine.every(entry => !entry.after || entry.after.startsWith(`${who}-`))).toBe(true);
      expect(ziaKeywordsSchema.parse({ entries: mine.slice(0, 32) }).entries.length).toBe(mine.length);
      expect(CAST_VOICES[who].lines.merci[0]).not.toBe(COMMON_KEYWORDS.find(entry => entry.id === 'merci')!.text);
    }
    // Roux s'attache plus vite que Gris.
    const merci = (who: 'roux' | 'gris') => commonKeywordsOf(who).find(entry => entry.id === `${who}-merci`)!.affection ?? 0;
    expect(merci('roux')).toBeGreaterThan(merci('gris'));
    // L'essai du Lab répond pour Rouge avec ses mots.
    const answer = answerTyped({ entries: [...commonKeywordsOf('noir')] }, 'merci', { heard: {}, seq: 0 }, undefined, 'noir');
    expect(answer.entry?.id).toBe('noir-merci');
  });
});
