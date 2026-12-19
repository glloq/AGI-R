import type { AiCastId } from '../ai-cast';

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
  /** Muette : ses messages restent écrits, sans voix. */
  readonly mute?: boolean | undefined;
}

/** Bornes des réglages (schéma du niveau et curseurs du Lab). */
export const VOICE_LIMITS = {
  rate: [1, 6], pitch: [0.4, 2.5], tone: [0.3, 2], artic: [0.3, 2], grain: [0, 2], pauses: [0.2, 3], melody: [0, 3],
} as const satisfies Record<string, readonly [number, number]>;
export type VoiceKnob = keyof typeof VOICE_LIMITS;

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
