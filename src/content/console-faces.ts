/**
 * Expression library of the AGI-R console screen. Each face is a handful of curve parameters,
 * drawn on demand into the screen canvas: no bitmap, no atlas, nothing preloaded. A room only
 * declares the faces its consoles may show (`ai-console.faces`); the others are never drawn.
 *
 * Coordinates are in screen units: x from -1 (left) to 1 (right), y from -1 (top) to 1 (bottom).
 */
export interface Eye {
  /** bar: rounded vertical bar; arc: curved stroke (closed or smiling eye); line: flat stroke;
   * chevron: > or < ; dot: small disc; ring: circle; none: hidden. */
  readonly shape: 'bar' | 'arc' | 'line' | 'chevron' | 'dot' | 'ring' | 'none';
  /** Bar height scale (0..1), or arc/chevron size. */
  readonly open?: number;
  /** Arc curvature: positive bulges up (happy, ^), negative down (sleepy, ‿). */
  readonly curve?: number;
  /** Brow slope drawn above the eye: positive = inner end down (angry), negative = up (worried). */
  readonly brow?: number;
}

export interface Mouth {
  readonly shape: 'line' | 'curve' | 'open' | 'o' | 'wave' | 'dots' | 'none';
  /** Width as a fraction of the screen half-width. */
  readonly width?: number;
  /** Curve: positive smiles, negative frowns. Open: height of the opening. */
  readonly curve?: number;
  readonly open?: number;
}

export type Mark = '?' | '!' | 'sweat' | 'zzz' | 'blush' | 'sound' | 'scan' | 'spinner' | 'dots' | 'check' | 'cross' |
  'bars' | 'equals' | 'sync' | 'link' | 'dash';

export interface Face {
  readonly label: string;
  /** Left and right eyes (one value: both eyes alike). */
  readonly eyes?: Eye | readonly [Eye, Eye];
  readonly mouth?: Mouth;
  readonly mark?: Mark;
  /** Horizontal gaze offset of the eyes (-1..1). */
  readonly look?: number;
}

const bar = (open = 1, brow?: number): Eye => ({ shape: 'bar', open, brow });
const arc = (curve: number, brow?: number): Eye => ({ shape: 'arc', curve, brow });

export const consoleFaces = {
  // Core states
  neutral: { label: 'Neutre', eyes: bar(), mouth: { shape: 'line', width: 0.22 } },
  friendly: { label: 'Amical', eyes: bar(), mouth: { shape: 'curve', width: 0.24, curve: 0.5 } },
  happy: { label: 'Heureux', eyes: arc(1), mouth: { shape: 'curve', width: 0.26, curve: 0.6 } },
  content: { label: 'Satisfait', eyes: { shape: 'line' }, mouth: { shape: 'curve', width: 0.2, curve: 0.4 } },
  relaxed: { label: 'Détendu', eyes: arc(-0.7), mouth: { shape: 'line', width: 0.2 } },
  sleepy: { label: 'Endormi', eyes: arc(-0.8), mouth: { shape: 'o', width: 0.08 }, mark: 'zzz' },
  blink: { label: 'Clignement', eyes: { shape: 'line' } },
  wink: { label: 'Clin d’œil', eyes: [bar(), { shape: 'chevron', open: -1 }], mouth: { shape: 'curve', width: 0.22, curve: 0.5 } },
  listening: { label: 'À l’écoute', eyes: bar(), mark: 'sound' },
  alert: { label: 'Alerte', eyes: bar(1.1), mark: '!' },
  // Emotions
  excited: { label: 'Enthousiaste', eyes: arc(1), mouth: { shape: 'open', width: 0.22, open: 0.3 } },
  proud: { label: 'Fier', eyes: arc(-0.5, 0.4), mouth: { shape: 'curve', width: 0.22, curve: 0.5 } },
  determined: { label: 'Déterminé', eyes: bar(0.8, 0.6), mouth: { shape: 'line', width: 0.2 } },
  confident: { label: 'Confiant', eyes: bar(0.85, 0.3), mouth: { shape: 'curve', width: 0.22, curve: 0.35 } },
  curious: { label: 'Curieux', eyes: [bar(0.9), bar(1.1, -0.5)], mouth: { shape: 'o', width: 0.08 }, look: 0.2 },
  thinking: { label: 'Réflexion', eyes: bar(), mouth: { shape: 'dots', width: 0.2 }, look: 0.3 },
  confused: { label: 'Perplexe', eyes: [bar(0.9), bar(1)], mouth: { shape: 'line', width: 0.2 }, mark: '?' },
  surprised: { label: 'Surpris', eyes: bar(1.15, -0.4), mouth: { shape: 'o', width: 0.12 } },
  shocked: { label: 'Choqué', eyes: bar(1.2, -0.6), mouth: { shape: 'open', width: 0.18, open: 0.35 }, mark: '!' },
  concerned: { label: 'Inquiet', eyes: bar(1, -0.5), mouth: { shape: 'curve', width: 0.2, curve: -0.4 } },
  worried: { label: 'Anxieux', eyes: bar(1, -0.7), mouth: { shape: 'wave', width: 0.22 } },
  sad: { label: 'Triste', eyes: arc(-0.6, -0.6), mouth: { shape: 'curve', width: 0.22, curve: -0.6 } },
  disappointed: { label: 'Déçu', eyes: { shape: 'line' }, mouth: { shape: 'line', width: 0.18 } },
  upset: { label: 'Contrarié', eyes: [{ shape: 'chevron', open: 1 }, { shape: 'chevron', open: -1 }], mouth: { shape: 'wave', width: 0.22 } },
  angry: { label: 'En colère', eyes: bar(0.9, 0.8), mouth: { shape: 'curve', width: 0.22, curve: -0.5 } },
  embarrassed: { label: 'Gêné', eyes: bar(), mouth: { shape: 'line', width: 0.14 }, mark: 'blush' },
  relieved: { label: 'Soulagé', eyes: arc(-0.7), mouth: { shape: 'curve', width: 0.2, curve: 0.3 }, mark: 'sweat' },
  // v82 (lot TF-2, docs/71): expressions of the V9D prototype
  mischief: { label: 'Malicieux', eyes: [arc(-0.5), bar(0.8, 0.5)], mouth: { shape: 'curve', width: 0.26, curve: 0.6 } },
  laugh: { label: 'Rire', eyes: arc(1), mouth: { shape: 'open', width: 0.26, open: 0.4 }, mark: 'blush' },
  yawn: { label: 'Bâillement', eyes: arc(-0.8), mouth: { shape: 'o', width: 0.16 } },
  dizzy: { label: 'Vertige', eyes: { shape: 'ring' }, mouth: { shape: 'wave', width: 0.2 } },
  disgusted: { label: 'Dégoûté', eyes: [bar(0.5, 0.5), bar(0.9)], mouth: { shape: 'wave', width: 0.16 }, look: -0.3 },
  bored: { label: 'Ennuyé', eyes: { shape: 'line' }, mouth: { shape: 'line', width: 0.22 } },
  furious: { label: 'Furieux', eyes: bar(0.9, 1), mouth: { shape: 'open', width: 0.24, open: 0.25 }, mark: '!' },
  suspicious: { label: 'Méfiant', eyes: bar(0.45, 0.6), mouth: { shape: 'line', width: 0.16 }, look: 0.3 },
  glitch: { label: 'Parasite', eyes: [bar(1), { shape: 'line' }], mouth: { shape: 'wave', width: 0.24 }, mark: 'bars' },
  panic: { label: 'Panique', eyes: bar(1.2, -0.8), mouth: { shape: 'open', width: 0.2, open: 0.4 }, mark: '!' },
  // Talking (lip-sync shapes)
  'talk-closed': { label: 'Parole : fermé', eyes: bar(), mouth: { shape: 'line', width: 0.2 } },
  'talk-a': { label: 'Parole : A', eyes: bar(), mouth: { shape: 'open', width: 0.16, open: 0.12 } },
  'talk-e': { label: 'Parole : E', eyes: bar(), mouth: { shape: 'open', width: 0.22, open: 0.18 } },
  'talk-o': { label: 'Parole : O', eyes: bar(), mouth: { shape: 'o', width: 0.12 } },
  'talk-m': { label: 'Parole : M/B/P', eyes: bar(), mouth: { shape: 'line', width: 0.14 } },
  // System states
  scanning: { label: 'Analyse', mark: 'scan', eyes: bar(0.9) },
  processing: { label: 'Traitement', mark: 'spinner' },
  loading: { label: 'Chargement', mark: 'dots' },
  analyzing: { label: 'Mesure', mark: 'bars' },
  calculating: { label: 'Calcul', mark: 'equals' },
  connecting: { label: 'Connexion', mark: 'link' },
  syncing: { label: 'Synchronisation', mark: 'sync' },
  complete: { label: 'Terminé', mark: 'check' },
  error: { label: 'Erreur', mark: 'cross' },
  offline: { label: 'Hors ligne', eyes: { shape: 'line' }, mouth: { shape: 'line', width: 0.12 }, mark: 'dash' },
} as const satisfies Record<string, Face>;

export type FaceId = keyof typeof consoleFaces;
export const faceIds = Object.keys(consoleFaces) as [FaceId, ...FaceId[]];
