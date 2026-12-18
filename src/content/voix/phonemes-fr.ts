import data from './phonemes-fr.json';
import { ZZFX_RATE, zzfxSamples } from '../../audio/zzfx';

/**
 * Voix des IA (SONS-5, 2026-12-18) : les 36 phonèmes français en ZzFX retenus sur la branche COMPOUI
 * (dernier testeur `tools/compoui/archives-voix/testeurs/09-debit-rapide`), et les cinq profils de voix
 * essayés. Rangé pour une future voix de ZIA et des autres IA : rien dans le jeu ni dans le Lab
 * n'importe ce module aujourd'hui, il ne pèse donc rien. `phonemes-fr.json` est régénéré par
 * `node --experimental-strip-types tools/compoui/exporter-voix.mjs` (voir docs/107).
 */

/** Une couche : départ en ms, puis les 21 réglages ZzFX natifs (même ordre que `ZZFX_PARAMS`). */
export type PhonemeLayer = readonly [offsetMs: number, params: readonly number[]];

export interface Phoneme {
  /** Code court (graphie française : `u` = /y/, `ou` = /u/, `zh` = J français, `k` = C dur). */
  readonly id: string;
  /** Symbole de l'alphabet phonétique international. */
  readonly ipa: string;
  /** Lettres et mot repère, par exemple « ou · roue ». */
  readonly example: string;
  /** Voyelles orales, nasales, semi-voyelles ou consonnes. */
  readonly family: string;
  readonly seed: number;
  readonly layers: readonly PhonemeLayer[];
}

/** Profil d'un personnage dans le testeur : débit (×100), hauteur, timbre, pauses, accent, souffle, mélodie. */
export interface VoiceProfile {
  readonly rate: number;
  readonly pitch: number;
  readonly tone: number;
  readonly pause: number;
  readonly accent: number;
  readonly noise: number;
  readonly melody: number;
  readonly note: string;
}

export const PHONEMES_FR: readonly Phoneme[] = data.phonemes as unknown as Phoneme[];

/**
 * Profils essayés (repères provisoires, pas encore liés aux IA du Lab) : `zia`, `ronds` (moustachu aux
 * yeux ronds), `points1` et `points2` (moustachus aux yeux points), `smiley` (smiley, bouche de ZIA).
 */
export const VOICE_PROFILES: Readonly<Record<string, VoiceProfile>> = data.voices;

export function phoneme(id: string): Phoneme | undefined {
  return PHONEMES_FR.find(entry => entry.id === id);
}

/** Le son d'un phonème, couches mélangées (22 050 Hz), tel que le testeur l'entend avant ses réglages de voix. */
export function phonemeSamples(entry: Phoneme): Float32Array {
  const at = (ms: number) => Math.round(ZZFX_RATE * ms / 1000);
  const parts = entry.layers.map(([offset, params]) => [at(offset), zzfxSamples(params, entry.seed)] as const);
  const out = new Float32Array(Math.max(...parts.map(([start, samples]) => start + samples.length)));
  for (const [start, samples] of parts) samples.forEach((value, index) => { out[start + index]! += value; });
  return out;
}
