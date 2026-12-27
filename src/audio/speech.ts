import type { AiVoice, VoiceBase } from '../content/voix/voices';
import { baseRate, MAX_SPOKEN_PHONEMES, moodFactor, VOICE_LIMITS } from '../content/voix/voices';
import type { ZiaMood } from '../content/zia';
import { PHONEMES_FR, VOICE_PROFILES, type Phoneme, type VoiceProfile } from '../content/voix/phonemes-fr';
import { isSpeechPause, SPEECH_PAUSES, transcribe, type SpokenWord } from '../content/voix/transcribe';
import { ZZFX_RATE, zzfxSamples } from './zzfx';

/**
 * Le moteur de lecture des IA (VOIX-1, docs/109) : texte → phonèmes → couches ZzFX enchaînées,
 * porté du dernier testeur de COMPOUI (`testeurs/09-debit-rapide/ui.js`, fonctions `voiceLayers`,
 * `clip`, `render`) avec ses réglages de voix (débit, hauteur, timbre, articulation, souffle, pauses,
 * mélodie de phrase, montée du « ? »). Chargé à la demande au premier message parlé : le jeu ne paie
 * ni les 36 phonèmes ni ce code tant qu'aucune IA ne parle. Rend des échantillons à 22 050 Hz.
 */

export const SPEECH_RATE = ZZFX_RATE;

const RECIPES: ReadonlyMap<string, Phoneme> = new Map(PHONEMES_FR.map(entry => [entry.id, entry]));
const VOWELS = new Set('a aa ai an e eu i in o oeu on or ou schwa u un'.split(' '));
const STOPS = new Set('p t k b d g'.split(' '));
const FRICATIVES = new Set(['s', 'ch', 'f', 'v', 'z', 'zh']);
const ms = (n: number) => Math.round(SPEECH_RATE * n / 1000);

interface Settings {
  readonly profile: VoiceProfile;
  readonly rate: number;
  readonly f: number;
  readonly tone: number;
  readonly artic: number;
  readonly grain: number;
  readonly pauses: number;
  readonly melody: number;
}

/** Les réglages effectifs d'une voix : ceux de l'auteur, sinon ceux de sa base, puis l'humeur (VOIX-2). */
function settingsOf(voice: AiVoice & { readonly base: VoiceBase }, mood?: ZiaMood): Settings {
  const profile = VOICE_PROFILES[voice.base] ?? VOICE_PROFILES.zia!;
  const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value));
  const rounded = (value: number) => Math.round(value * 1000) / 1000;
  return {
    profile,
    rate: rounded(clamp((voice.rate ?? baseRate(profile.rate)) * moodFactor(voice, mood, 'rate'), VOICE_LIMITS.rate)),
    f: rounded(clamp((voice.pitch ?? 1 + profile.pitch / 100) * moodFactor(voice, mood, 'pitch'), VOICE_LIMITS.pitch)),
    tone: voice.tone ?? 1,
    artic: rounded((voice.artic ?? 1) * moodFactor(voice, mood, 'artic')),
    grain: rounded((voice.grain ?? 1) * moodFactor(voice, mood, 'grain')),
    pauses: (voice.pauses ?? 1) * moodFactor(voice, mood, 'pauses'),
    melody: (voice.melody ?? 1) * moodFactor(voice, mood, 'melody'),
  };
}

/** Débit d'une consonne : les occlusives et fricatives raccourcissent moins (lisibles en voix rapide). */
function timeScale(name: string, rate: number) {
  if (rate <= 1) return 1 / rate;
  if (STOPS.has(name)) return Math.max(0.29, rate ** -0.62);
  if (FRICATIVES.has(name)) return Math.max(0.24, rate ** -0.77);
  return 1 / rate;
}

function voiceLayers(recipe: Phoneme, name: string, s: Settings, contour: number) {
  const t = timeScale(name, s.rate);
  return recipe.layers.map(([offset, raw]) => {
    const p = [...raw];
    const noise = p[6] === 4;
    if (!noise) {
      p[2]! *= s.f * (1 + contour);
      const maxFrequency = SPEECH_RATE * 0.43;
      if (p[2]! > maxFrequency) {
        p[0]! *= Math.max(0, 1 - (p[2]! - maxFrequency) / (SPEECH_RATE * 0.068));
        p[2] = maxFrequency;
      }
      p[8]! *= s.f;
      p[13] = Math.min(1.7, p[13]! * s.grain);
      if (p[6] === 0 && p[2]! > 500) p[0]! *= Math.pow(s.tone, Math.min(1.7, p[2]! / 1500));
    }
    if (p[20] && !noise) p[20] *= s.profile.tone * s.tone;
    for (const slot of [3, 4, 5, 16, 18]) p[slot]! *= t;
    if (noise) p[0]! *= s.profile.noise * s.grain;
    return [ms(offset * t), p] as const;
  });
}

const power = (x: Float32Array) => {
  let sum = 0;
  for (const v of x) sum += v * v;
  return Math.sqrt(sum / Math.max(1, x.length));
};

/** Le son d'un phonème dans une voix, niveau égalisé, bords adoucis ; gardé en cache. */
const cache = new Map<string, Float32Array>();
function clip(name: string, s: Settings, contour: number) {
  const key = [name, s.profile.note, s.rate, s.f, contour, s.tone, s.artic, s.grain].join(':');
  const known = cache.get(key);
  if (known) return known;
  const recipe = RECIPES.get(name)!;
  const parts = voiceLayers(recipe, name, s, contour).map(([at, params]) => [at, zzfxSamples(params, recipe.seed)] as const);
  const buffer = new Float32Array(Math.max(1, ...parts.map(([at, x]) => at + x.length)));
  for (const [at, x] of parts) for (let i = 0; i < x.length; i++) buffer[at + i]! += x[i]!;
  const level = VOWELS.has(name) ? 0.105 : (STOPS.has(name) ? 0.058 : 0.079) * s.profile.accent * s.artic;
  const gain = level / Math.max(1e-8, power(buffer));
  const edge = Math.max(1, Math.min(ms(STOPS.has(name) ? 1 : 2.5), Math.floor((buffer.length - 1) / 5)));
  const out = buffer.map((v, i) => v * gain * Math.min(1, i / edge, (buffer.length - 1 - i) / edge));
  if (cache.size >= 150) cache.delete(cache.keys().next().value!);
  cache.set(key, out);
  return out;
}

/** Les échantillons d'une suite de phonèmes (codes inconnus ignorés), ou undefined si rien à dire. */
export function renderPhonemes(tokens: readonly string[], voice: AiVoice & { readonly base: VoiceBase }, mood?: ZiaMood): Float32Array | undefined {
  const s = settingsOf(voice, mood);
  const known = tokens.filter(token => isSpeechPause(token) || RECIPES.has(token));
  const parts: (readonly [number, Float32Array])[] = [];
  let cursor = 0;
  let last: string | undefined;
  let beat = 0;
  let spoken = 0;
  for (const [index, t] of known.entries()) {
    if (isSpeechPause(t)) {
      cursor += ms(SPEECH_PAUSES[t]! * s.profile.pause * s.pauses / s.rate);
      last = undefined;
      if (t !== '|') beat = 0;
      continue;
    }
    if (++spoken > MAX_SPOKEN_PHONEMES) break;
    const vowel = VOWELS.has(t);
    // La fin de la phrase qui suit : « ? » monte, « ! » et « . » descendent.
    let terminal: string | undefined;
    for (let j = index + 1; j < known.length; j++) {
      const next = known[j]!;
      if (isSpeechPause(next) && next !== '|') { terminal = next; break; }
      if (VOWELS.has(next)) break;
    }
    const base = vowel ? (terminal === '?' ? 0.135 : terminal === '!' ? -0.10 : terminal ? -0.064 : [0.05, 0.023, 0.005, -0.025][beat % 4]!) : 0;
    if (vowel) beat++;
    const contour = Math.round(base * s.melody * s.profile.melody * 1000) / 1000;
    const buffer = clip(t, s, contour);
    const overlap = last ? (STOPS.has(t) ? Math.min(1, 2 / s.rate) : Math.min(4, 4 / s.rate)) : 0;
    cursor = Math.max(0, cursor - ms(overlap));
    parts.push([cursor, buffer]);
    cursor += buffer.length;
    last = t;
  }
  if (!parts.length) return undefined;
  const pcm = new Float32Array(cursor + ms(30 / s.rate));
  for (const [at, x] of parts) for (let i = 0; i < x.length; i++) pcm[at + i]! += x[i]!;
  let peak = 0;
  for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  if (!Number.isFinite(peak) || peak === 0) return undefined;
  if (peak > 0.85) {
    const trim = 0.85 / peak;
    for (let i = 0; i < pcm.length; i++) pcm[i]! *= trim;
  }
  return pcm;
}

/** Ce qui change la façon de dire (VOIX-2) : l'humeur de l'IA et le lexique du niveau. */
export interface SpeechContext {
  readonly mood?: ZiaMood | undefined;
  readonly lexicon?: readonly SpokenWord[] | undefined;
}

/** Ce que dit une IA, dans sa voix : le texte transcrit (lexique du niveau compris) puis rendu dans son humeur. */
export function renderSpeech(text: string, voice: AiVoice & { readonly base: VoiceBase }, context: SpeechContext = {}) {
  return renderPhonemes(transcribe(text, context.lexicon).tokens, voice, context.mood);
}
