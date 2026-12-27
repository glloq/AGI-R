import type { AiCastId } from '../ai-cast';
import type { ZiaMood } from '../zia';

/**
 * La voix de chaque IA (VOIX-1, docs/109, greg 2026-12-19) : une des cinq voix de base du testeur
 * COMPOUI, puis les réglages de l'auteur, rangés dans `settings.voices[<IA>]` du niveau (champ
 * facultatif : absent, la voix de base de l'IA telle que le testeur la joue). Pur : ni son, ni JSON
 * des phonèmes (le jeu ne les charge qu'au premier message parlé).
 */

/** Les cinq voix de base du testeur 09 (même ordre que `VOICE_PROFILES`). */
export const voiceBases = ['zia', 'ronds', 'points1', 'points2', 'smiley'] as const;
export type VoiceBase = (typeof voiceBases)[number];

export const VOICE_BASE_LABELS: Readonly<Record<VoiceBase, string>> = {
  zia: 'Informatique (aiguë, rapide)',
  ronds: 'Solennelle (grave, lente)',
  points1: 'Douce (tranquille, ronde)',
  points2: 'Normale mate (directe)',
  smiley: 'Normale claire (vive)',
};

/** La voix de base de chaque IA, tranchée pour coller à son rôle (docs/109 § 2). */
export const DEFAULT_VOICE_BASE: Readonly<Record<AiCastId, VoiceBase>> = {
  zia: 'zia', // coordination : informatique
  noir: 'ronds', // Rouge, direction : solennelle
  bleu: 'points2', // technique : normale mate
  gris: 'points1', // observation : douce
  roux: 'smiley', // initiative : claire et vive
};

/**
 * Réglages d'une voix ; chaque champ absent garde la valeur de la base. `rate` : débit (×, le
 * testeur va de 1 à 6) ; `pitch` : hauteur (×) ; les autres sont des facteurs autour de 1 comme les
 * curseurs « experts » du testeur (timbre, articulation, souffle, pauses, mélodie).
 */
export interface AiVoice {
  readonly base?: VoiceBase | undefined;
  readonly rate?: number | undefined;
  readonly pitch?: number | undefined;
  readonly tone?: number | undefined;
  readonly artic?: number | undefined;
  readonly grain?: number | undefined;
  readonly pauses?: number | undefined;
  readonly melody?: number | undefined;
  /** VOIX-2 (docs/112) : force de l'humeur sur la voix (0 : jamais, 1 : absent, 2 : très marquée). */
  readonly mood?: number | undefined;
  /** VOIX-3 : volume de cette IA (×, 0 à 2 ; absent : 1), en plus du réglage « Voix des IA » du joueur. */
  readonly volume?: number | undefined;
  /** COMPLEXE-5 (docs/178) : elle parle par le haut-parleur proche de R-01, même avec du réseau (absent : par le réseau). */
  readonly speaker?: boolean | undefined;
  /** TEL-2 (docs/187) : ses questions restent une notification (absent : elles ouvrent le téléphone). */
  readonly quiet?: true | undefined;
  /** Muette : ses messages restent écrits, sans voix. */
  readonly mute?: boolean | undefined;
}

/** Bornes des réglages (schéma du niveau et curseurs du Lab). */
export const VOICE_LIMITS = {
  rate: [1, 6], pitch: [0.4, 2.5], tone: [0.3, 2], artic: [0.3, 2], grain: [0, 2], pauses: [0.2, 3], melody: [0, 3], mood: [0, 2], volume: [0, 2],
} as const satisfies Record<string, readonly [number, number]>;
export type VoiceKnob = keyof typeof VOICE_LIMITS;

/**
 * Débit de base plus lent (greg, 2026-12-25 : « réduire la vitesse de lecture des phonèmes » des 5 IA) :
 * le débit des profils du testeur multiplié par ce facteur. Un débit réglé par l'auteur reste tel quel.
 */
export const BASE_RATE_SCALE = 0.6;
/** Le débit de base d'une voix à partir de celui de son profil (×100, comme le testeur), au pas de 0,05 du curseur « Débit ». */
export const baseRate = (profileRate: number) => Math.max(VOICE_LIMITS.rate[0], Math.round(profileRate * BASE_RATE_SCALE / 5) * 5 / 100);

/** La voix d'une IA dans un niveau, base comprise. */
export function voiceOf(voices: Partial<Record<AiCastId, AiVoice>> | undefined, who: AiCastId): AiVoice & { readonly base: VoiceBase } {
  const own = voices?.[who];
  return { ...own, base: own?.base ?? DEFAULT_VOICE_BASE[who] };
}

/** Une réplique trop longue est coupée à ce nombre de phonèmes (le rendu reste court). */
export const MAX_SPOKEN_PHONEMES = 220;

/** Phrase d'essai de chaque IA dans le Lab. */
export const VOICE_SAMPLE: Readonly<Record<AiCastId, string>> = {
  zia: 'Bonjour R-01. Le sas est ouvert, avance vers la lumière verte.',
  noir: 'Ici la direction. Ce robot doit sortir du complexe.',
  bleu: 'Maintenance. Le moteur de la porte est coupé, active le bouton.',
  gris: 'Je te vois. Tout va bien, pousse le cube.',
  roux: 'Salut ! Tu veux essayer ? Vite, tourne à gauche !',
};

/** Les réglages qu'une humeur fait varier (facteurs, 1 = sans effet). */
export type MoodKnob = 'rate' | 'pitch' | 'melody' | 'grain' | 'pauses' | 'artic';

/**
 * La voix selon l'humeur (VOIX-2, docs/112) : chaque humeur de `ZIA_MOODS` pousse débit, hauteur,
 * mélodie, souffle, pauses et articulation de l'IA qui parle, à la force réglée par l'auteur
 * (`AiVoice.mood`, facteur ^ force). Calme : la voix telle quelle.
 */
export const MOOD_VOICE: Readonly<Record<ZiaMood, Partial<Record<MoodKnob, number>>>> = {
  neutral: {},
  happy: { rate: 1.08, pitch: 1.08, melody: 1.5 },
  mischief: { rate: 1.12, pitch: 1.06, melody: 1.7, pauses: 0.85 },
  proud: { rate: 0.92, pitch: 0.96, melody: 1.25, pauses: 1.15, artic: 1.1 },
  curious: { rate: 0.97, pitch: 1.07, melody: 1.6 },
  concerned: { rate: 1.1, pitch: 1.04, melody: 0.6, grain: 1.3 },
  sulky: { rate: 0.85, pitch: 0.92, melody: 0.4, pauses: 1.3 },
  sleepy: { rate: 0.7, pitch: 0.88, melody: 0.5, pauses: 1.6, grain: 1.4, artic: 0.8 },
  angry: { rate: 1.18, pitch: 0.95, melody: 0.8, pauses: 0.8, grain: 1.2, artic: 1.35 },
};

/** Le facteur d'un réglage pour une humeur, à la force de la voix. */
export function moodFactor(voice: AiVoice, mood: ZiaMood | undefined, knob: MoodKnob) {
  const factor = mood ? MOOD_VOICE[mood][knob] : undefined;
  return factor === undefined ? 1 : factor ** (voice.mood ?? 1);
}
