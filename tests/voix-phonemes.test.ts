import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { PHONEMES_FR, VOICE_PROFILES, phoneme } from '../src/content/voix/phonemes-fr';
import { phonemeSamples } from '../src/audio/phonemes';
import { speech } from '../src/apps/sound-editor/catalogue/speech';

describe('voix des IA : 36 phonèmes ZzFX rangés depuis COMPOUI (SONS-5)', () => {
  it('garde les 36 phonèmes du Lab, chacun en couches de 21 réglages ZzFX', () => {
    expect(PHONEMES_FR).toHaveLength(36);
    expect(PHONEMES_FR.map(entry => 'fr-' + entry.id)).toEqual(speech.map(entry => entry.id));
    for (const entry of PHONEMES_FR) {
      expect(entry.layers.length).toBeGreaterThan(0);
      for (const [offset, params] of entry.layers) {
        expect(offset).toBeGreaterThanOrEqual(0);
        expect(params).toHaveLength(21);
        expect(params.every(Number.isFinite)).toBe(true);
      }
    }
    expect(phoneme('zh')?.ipa).toBe('ʒ');
  });

  it('donne un son court et audible pour chaque phonème', () => {
    for (const entry of PHONEMES_FR) {
      const samples = phonemeSamples(entry);
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      expect(samples.length / 22050, entry.id).toBeLessThan(0.4);
      expect(peak, entry.id).toBeGreaterThan(0.05);
    }
  });

  it('garde les cinq profils de voix du testeur', () => {
    expect(Object.keys(VOICE_PROFILES)).toEqual(['zia', 'ronds', 'points1', 'points2', 'smiley']);
    expect(VOICE_PROFILES.zia!.rate).toBe(380);
  });

  it('reste identique au dernier testeur de COMPOUI', () => {
    expect(() => execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'tools/compoui/exporter-voix.mjs', '--check'], { stdio: 'pipe' })).not.toThrow();
  });
});
