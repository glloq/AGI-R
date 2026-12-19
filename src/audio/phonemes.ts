import type { Phoneme } from '../content/voix/phonemes-fr';
import { ZZFX_RATE, zzfxSamples } from './zzfx';

/** Le son d'un phonème (SONS-5), couches mélangées (22 050 Hz), tel que le testeur l'entend avant ses réglages de voix. */
export function phonemeSamples(entry: Phoneme): Float32Array {
  const at = (ms: number) => Math.round(ZZFX_RATE * ms / 1000);
  const parts = entry.layers.map(([offset, params]) => [at(offset), zzfxSamples(params, entry.seed)] as const);
  const out = new Float32Array(Math.max(...parts.map(([start, samples]) => start + samples.length)));
  for (const [start, samples] of parts) samples.forEach((value, index) => { out[start + index]! += value; });
  return out;
}
