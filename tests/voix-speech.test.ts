import { describe, expect, it } from 'vitest';
import { aiCastIds } from '../src/content/ai-cast';
import { roomSchema } from '../src/content/room-migrations';
import { acousticLabRoom } from '../src/content/maps/acoustic-lab';
import { transcribe } from '../src/content/voix/transcribe';
import { DEFAULT_VOICE_BASE, MAX_SPOKEN_PHONEMES, voiceOf } from '../src/content/voix/voices';
import { PHONEMES_FR } from '../src/content/voix/phonemes-fr';
import { renderPhonemes, renderSpeech, SPEECH_RATE } from '../src/audio/speech';

describe('voix des IA : texte → phonèmes → son (VOIX-1)', () => {
  it('transcrit comme le testeur 09 de COMPOUI', () => {
    expect(transcribe('Bonjour, ZIA !').tokens).toEqual(['b', 'on', 'zh', 'ou', 'r', ',', 'z', 'i', 'a', '!']);
    expect(transcribe('la porte').tokens).toEqual(['l', 'a', '|', 'p', 'or', 'r', 't']);
    expect(transcribe('chanter').tokens).toEqual(['ch', 'an', 't', 'e']);
    expect(transcribe('3').tokens).toEqual(['t', 'r', 'w', 'a']);
    const known = new Set(PHONEMES_FR.map(entry => entry.id));
    for (const token of transcribe('Le gnome ingénieux pousse huit cubes vers la lumière, chez Oscar ; vite !').tokens) {
      expect(known.has(token) || /^[|,;:.!?…]$/.test(token), token).toBe(true);
    }
  });

  it('donne à chaque IA sa voix de base, que l’auteur peut changer', () => {
    expect(aiCastIds.map(id => voiceOf(undefined, id).base)).toEqual(['zia', 'ronds', 'points2', 'points1', 'smiley']);
    expect(voiceOf({ bleu: { rate: 2 } }, 'bleu')).toEqual({ rate: 2, base: DEFAULT_VOICE_BASE.bleu });
  });

  it('rend une phrase audible, plus lente quand le débit baisse', () => {
    const zia = voiceOf(undefined, 'zia');
    const fast = renderSpeech('Bonjour R-01, avance vers la porte.', zia)!;
    const slow = renderSpeech('Bonjour R-01, avance vers la porte.', { ...zia, rate: 1.5 })!;
    const peak = fast.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    expect(peak).toBeGreaterThan(0.1);
    expect(peak).toBeLessThanOrEqual(0.85 + 1e-6);
    expect(fast.length / SPEECH_RATE).toBeGreaterThan(0.5);
    expect(fast.length / SPEECH_RATE).toBeLessThan(4);
    expect(slow.length).toBeGreaterThan(fast.length * 1.5);
    expect(renderSpeech('  ', zia)).toBeUndefined();
  });

  it('coupe une réplique trop longue', () => {
    const tokens = Array.from({ length: MAX_SPOKEN_PHONEMES * 2 }, () => 'a');
    const all = renderPhonemes(tokens, voiceOf(undefined, 'zia'))!;
    const half = renderPhonemes(tokens.slice(0, MAX_SPOKEN_PHONEMES), voiceOf(undefined, 'zia'))!;
    expect(all.length).toBe(half.length);
  });

  it('range les voix dans les réglages du niveau, bornes vérifiées', () => {
    const room = acousticLabRoom();
    const parseRoom = (value: unknown) => roomSchema.parse(value);
    expect(() => parseRoom({ ...room, settings: { ...room.settings, voices: { zia: { base: 'smiley', rate: 4, mute: true }, roux: { melody: 2 } } } })).not.toThrow();
    expect(() => parseRoom({ ...room, settings: { ...room.settings, voices: { zia: { rate: 40 } } } })).toThrow();
    expect(() => parseRoom({ ...room, settings: { ...room.settings, voices: { inconnue: {} } } })).toThrow();
  });
});
