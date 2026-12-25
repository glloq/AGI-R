import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { GAME_LEXICON, numberWords, transcribe } from '../src/content/voix/transcribe';
import { MOOD_VOICE, moodFactor, voiceOf } from '../src/content/voix/voices';
import { PHONEMES_FR } from '../src/content/voix/phonemes-fr';
import { renderSpeech, SPEECH_RATE } from '../src/audio/speech';
import { ziaMoods } from '../src/content/zia';

const said = (text: string, lexicon?: Parameters<typeof transcribe>[1]) => transcribe(text, lexicon).tokens.join(' ');

describe('prononciation des IA (VOIX-2, docs/112)', () => {
  it('dit « R-01 », les sigles et les nombres comme on les lit', () => {
    expect(said('R-01')).toBe('ai r | z e r o | un');
    expect(said('B7')).toBe('b e | s ai t');
    expect(said('le HP')).toBe('l schwa | a ch | p e');
    expect(said('ZIA')).toBe('z i a');
    expect(numberWords(21)).toBe('vingt et un');
    expect(numberWords(71)).toBe('soixante et onze');
    expect(numberWords(80)).toBe('quatre vingts');
    expect(numberWords(97)).toBe('quatre vingt dix sept');
    expect(numberWords(2048)).toBe('deux mille quarante huit');
    expect(said('12')).toBe('d ou z');
  });

  it('lit mieux les graphies courantes', () => {
    expect(said('cherche')).toBe('ch ai r ch');
    expect(said('travail')).toBe('t r a v a j');
    expect(said('chenilles')).toBe('ch schwa n i j');
    expect(said('pièce')).toBe('p j ai s');
    expect(said('suis')).toBe('s hui i');
    expect(said('solution')).toBe('s or l u s j on');
    expect(said('complexe')).toBe('k on p l ai k s');
    expect(said('bravo')).toBe('b r a v o');
    expect(said('dit')).toBe('d i');
    const known = new Set(PHONEMES_FR.map(entry => entry.id));
    for (const token of transcribe('Aujourd’hui, R-01 cherche 12 pièces ; le HP travaille, ouais !').tokens) {
      expect(known.has(token) || /^[|,;:.!?…]$/.test(token), token).toBe(true);
    }
  });

  it('suit le lexique du niveau avant celui du jeu, en texte ou en sons', () => {
    expect(GAME_LEXICON.some(entry => entry.word === 'R-01')).toBe(true);
    expect(said('Dis Zorg', [{ word: 'zorg', say: 'zorgue' }])).toBe('d i | z or r g');
    expect(said('Dis ZORG !', [{ word: 'Zorg', say: '/z or r g/' }])).toBe('d i | z or r g !');
    expect(said('R-01', [{ word: 'r-01', say: 'robot' }])).toBe('r o b o');
    expect(transcribe('Le zorg', [{ word: 'zorg', say: 'zorgue' }]).uncertain).not.toContain('zorg');
    const room = acousticLabRoom();
    expect(() => roomSchema.parse({ ...room, settings: { ...room.settings, lexicon: [{ word: 'R-01', say: 'èr zéro un' }], voices: { zia: { mood: 1.5 } } } })).not.toThrow();
    expect(() => roomSchema.parse({ ...room, settings: { ...room.settings, lexicon: [{ word: '', say: 'x' }] } })).toThrow();
    expect(() => roomSchema.parse({ ...room, settings: { ...room.settings, voices: { zia: { mood: 3 } } } })).toThrow();
  });

  it('change la voix selon l’humeur, à la force réglée', () => {
    const zia = voiceOf(undefined, 'zia');
    expect(Object.keys(MOOD_VOICE).sort()).toEqual([...ziaMoods].sort());
    expect(moodFactor(zia, 'neutral', 'rate')).toBe(1);
    expect(moodFactor({ ...zia, mood: 0 }, 'sleepy', 'rate')).toBe(1);
    expect(moodFactor({ ...zia, mood: 2 }, 'sleepy', 'rate')).toBeCloseTo(0.49);
    const text = 'Bonjour R-01, avance vers la porte.';
    const calm = renderSpeech(text, zia)!;
    const sleepy = renderSpeech(text, zia, { mood: 'sleepy' })!;
    const angry = renderSpeech(text, zia, { mood: 'angry' })!;
    expect(sleepy.length).toBeGreaterThan(calm.length * 1.2);
    expect(angry.length).toBeLessThan(calm.length);
    expect(renderSpeech(text, { ...zia, mood: 0 }, { mood: 'sleepy' })!.length).toBe(calm.length);
    expect(calm.length / SPEECH_RATE).toBeLessThan(4);
  });
});

describe('voix plus lentes (VOIX-3, greg 2026-12-25)', () => {
  it('ralentit le débit de base des 5 IA, sans toucher un débit réglé par l’auteur', async () => {
    const { baseRate, BASE_RATE_SCALE } = await import('../src/content/voix/voices');
    const { VOICE_PROFILES } = await import('../src/content/voix/phonemes-fr');
    expect(BASE_RATE_SCALE).toBeLessThan(1);
    for (const profile of Object.values(VOICE_PROFILES)) expect(baseRate(profile.rate)).toBeLessThan(profile.rate / 100);
    expect(baseRate(VOICE_PROFILES.smiley!.rate)).toBe(2);
    const zia = voiceOf(undefined, 'zia');
    const text = 'Bonjour R-01, avance vers la porte.';
    const slow = renderSpeech(text, zia)!;
    const before = renderSpeech(text, { ...zia, rate: VOICE_PROFILES.zia!.rate / 100 })!;
    expect(slow.length).toBeGreaterThan(before.length * 1.3);
  });
});
