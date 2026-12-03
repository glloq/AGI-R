import { properties, type AnimationTarget, type PropertyId } from './properties';
import type { AnimationClip, AnimationTrack, Stagger } from './schema';
import type { Easing } from './easing';

/**
 * Ready-made animations of the Studio's simple mode (« Comportements »): choosing one on the
 * selected objects writes an ordinary clip, made of the same tracks, properties and behaviours
 * an author would set by hand. Nothing here is special to the engine: the result can be opened
 * in the timeline and changed freely.
 */
export interface AnimationPreset {
  readonly id: string;
  readonly label: string;
  readonly category: 'Éclairage' | 'Rotation' | 'Translation' | 'Mécanismes' | 'Matière';
  readonly description: string;
  /**
   * What it costs while it plays, in pictures the view must draw (it draws on demand, 20 per second
   * at most): `low` a few per second (values change by steps), `medium` about half of them, `high`
   * every picture, `once` a movement that ends and then costs nothing. Measured by
   * tests/animation-preset-cost.test.ts.
   */
  readonly cost: PresetCost;
  /** Properties the preset writes: an entity must accept at least one way of playing it. */
  readonly needs: readonly PropertyId[];
  /** The clip, for these entities (all accepted by `presetRefusal`). */
  readonly build: (targets: readonly AnimationTarget[]) => PresetClip;
}
export type PresetCost = 'low' | 'medium' | 'high' | 'once';
export const presetCostLabels: Record<PresetCost, readonly [string, string]> = {
  low: ['Économe', 'Change par à-coups : quelques images par seconde seulement.'],
  medium: ['Modéré', 'Change souvent : environ une image sur deux est redessinée.'],
  high: ['Continu', 'Change à chaque image : la vue est redessinée en continu (20 images par seconde) tant que l’animation joue.'],
  once: ['Ponctuel', 'Un mouvement qui se termine : plus rien à dessiner après la fin.'],
};
export type PresetClip = Pick<AnimationClip, 'duration' | 'loop' | 'autoplay' | 'end'> & { readonly tracks: AnimationTrack[] };

type Params = Record<string, number | boolean | string | number[]>;
const ids = (targets: readonly AnimationTarget[]) => targets.map(target => target.id);
const isLight = (target: AnimationTarget) => target.mechanism?.type === 'light';

function behaviour(id: string, targets: readonly AnimationTarget[], property: PropertyId, name: string, params: Params = {}, more: { stagger?: Stagger; pivot?: [number, number, number]; blend?: 'add' } = {}): AnimationTrack {
  return { id, type: 'behaviour', enabled: true, targets: ids(targets), property, behaviour: name, params, start: 0, ...more };
}
type Point = readonly [number, number | boolean | string | readonly number[]] | readonly [number, number | boolean | string | readonly number[], Easing];
function keys(id: string, targets: readonly AnimationTarget[], property: PropertyId, points: readonly Point[], more: { pivot?: [number, number, number]; stagger?: Stagger } = {}): AnimationTrack {
  return { id, type: 'keys', enabled: true, targets: ids(targets), property, keys: points.map(([t, v, ease]) => ({ t, v: (typeof v === 'object' ? [...v] : v) as number | boolean | string | number[], ...(ease ? { ease } : {}) })), ...more };
}

/**
 * A level that lights follow with their intensity and other objects with the glow of their
 * material: one track for each kind present in the selection.
 */
function glow(targets: readonly AnimationTarget[], name: string, params: Params, stagger?: Stagger): AnimationTrack[] {
  const lights = targets.filter(isLight);
  const others = targets.filter(target => !isLight(target));
  const more = stagger ? { stagger } : {};
  return [
    ...(lights.length ? [behaviour('lumieres', lights, 'light.intensity', name, params, more)] : []),
    ...(others.length ? [behaviour('lueur', others, 'material.emission', name, params, more)] : []),
  ];
}
const loop = (tracks: AnimationTrack[], duration = 4): PresetClip => ({ duration, loop: 'loop', autoplay: true, end: 'hold', tracks });
const once = (tracks: AnimationTrack[], duration: number): PresetClip => ({ duration, loop: 'none', autoplay: false, end: 'hold', tracks });
const GLOW = ['light.intensity', 'material.emission'] as const;

export const animationPresets: readonly AnimationPreset[] = [
  {
    id: 'blink', label: 'Clignotement', category: 'Éclairage', cost: 'low', needs: GLOW,
    description: 'Allumé une demi-seconde, éteint une demi-seconde, sans fin.',
    build: targets => loop(glow(targets, 'blink', { period: 1 })),
  },
  {
    id: 'pulse', label: 'Pulsation', category: 'Éclairage', cost: 'high', needs: GLOW,
    description: 'Monte et descend en douceur (veilleuse, machine au repos).',
    build: targets => loop(glow(targets, 'pulse', { period: 2.4 })),
  },
  {
    id: 'flicker', label: 'Scintillement', category: 'Éclairage', cost: 'medium', needs: GLOW,
    description: 'Niveau instable, comme une flamme ou une ampoule fatiguée.',
    build: targets => loop(glow(targets, 'flicker', { rate: 8, low: 0.6 })),
  },
  {
    id: 'neon', label: 'Néon défectueux', category: 'Éclairage', cost: 'low', needs: GLOW,
    description: 'Reste allumé, avec des salves de coupures brèves.',
    build: targets => loop(glow(targets, 'neon', { fault: 0.3 }), 8),
  },
  {
    id: 'chase', label: 'Chenillard', category: 'Éclairage', cost: 'low', needs: GLOW,
    description: 'Chaque objet s’allume à son tour, dans l’ordre de la sélection.',
    build: targets => {
      const period = Math.max(0.8, targets.length * 0.25);
      return loop(glow(targets, 'blink', { period, duty: Math.max(0.05, 1 / Math.max(2, targets.length)) }, { mode: 'fixed', step: period / Math.max(1, targets.length) }), period);
    },
  },
  {
    id: 'beacon', label: 'Gyrophare', category: 'Éclairage', cost: 'high', needs: ['transform.rotation'],
    description: 'Tourne sur lui-même en éclairant par à-coups réguliers.',
    build: targets => loop([
      behaviour('rotation', targets, 'transform.rotation', 'spin', { axis: 'y', speed: 240 }),
      ...glow(targets, 'pulse', { period: 1.5, low: 0.4 }),
    ], 3),
  },
  {
    id: 'colours', label: 'Alternance de couleurs', category: 'Éclairage', cost: 'low', needs: ['light.color', 'material.color'],
    description: 'Passe d’une couleur à l’autre (signalisation).',
    build: targets => {
      const lights = targets.filter(isLight);
      const others = targets.filter(target => !isLight(target));
      return loop([
        ...(lights.length ? [behaviour('couleur-lumiere', lights, 'light.color', 'color-cycle', { period: 1.6 })] : []),
        ...(others.length ? [behaviour('couleur', others, 'material.color', 'color-cycle', { period: 1.6 })] : []),
      ]);
    },
  },
  {
    id: 'power-up', label: 'Montée en puissance', category: 'Éclairage', cost: 'once', needs: GLOW,
    description: 'S’allume par à-coups puis se stabilise, une fois (à déclencher).',
    build: targets => {
      const points = [[0, 0], [0.15, 0.6, 'step'], [0.3, 0.1, 'step'], [0.55, 0.8, 'step'], [0.7, 0.3, 'step'], [1.1, 0.5, 'linear'], [2.2, 1, 'ease-out']] as const;
      const lights = targets.filter(isLight);
      const others = targets.filter(target => !isLight(target));
      return once([
        ...(lights.length ? [keys('lumieres', lights, 'light.intensity', points)] : []),
        ...(others.length ? [keys('lueur', others, 'material.emission', points)] : []),
      ], 2.2);
    },
  },
  {
    id: 'emergency', label: 'Urgence', category: 'Éclairage', cost: 'high', needs: GLOW,
    description: 'Rouge, pulsation lente et régulière (pas d’éclair rapide).',
    build: targets => {
      const lights = targets.filter(isLight);
      const others = targets.filter(target => !isLight(target));
      return loop([
        ...(lights.length ? [keys('rouge-lumiere', lights, 'light.color', [[0, '#ff2a1f']])] : []),
        ...(others.length ? [keys('rouge', others, 'material.color', [[0, '#ff5a4f']])] : []),
        ...glow(targets, 'pulse', { period: 1.2, low: 0.15 }),
      ], 2.4);
    },
  },
  {
    id: 'fan', label: 'Ventilateur', category: 'Rotation', cost: 'high', needs: ['transform.rotation'],
    description: 'Tourne sans fin autour de son axe.',
    build: targets => loop([behaviour('rotation', targets, 'transform.rotation', 'spin', { axis: 'y', speed: 360 })], 1),
  },
  {
    id: 'gears', label: 'Engrenages', category: 'Rotation', cost: 'high', needs: ['transform.rotation'],
    description: 'Rotation lente ; un objet sur deux tourne dans l’autre sens.',
    build: targets => {
      const even = targets.filter((_, index) => index % 2 === 0);
      const odd = targets.filter((_, index) => index % 2 === 1);
      return loop([
        behaviour('sens-a', even, 'transform.rotation', 'spin', { axis: 'z', speed: 45 }),
        ...(odd.length ? [behaviour('sens-b', odd, 'transform.rotation', 'spin', { axis: 'z', speed: -45 })] : []),
      ], 8);
    },
  },
  {
    id: 'turntable', label: 'Plateau indexé', category: 'Rotation', cost: 'medium', needs: ['transform.rotation'],
    description: 'Avance d’un quart de tour, marque un arrêt, recommence.',
    build: targets => loop([behaviour('rotation', targets, 'transform.rotation', 'index', { axis: 'y', step: 90, move: 0.8, dwell: 1.2 })], 8),
  },
  {
    id: 'pendulum', label: 'Balancier', category: 'Rotation', cost: 'high', needs: ['transform.rotation'],
    description: 'Oscille de part et d’autre de sa position de repos.',
    build: targets => loop([behaviour('rotation', targets, 'transform.rotation', 'swing', { axis: 'z', angle: 25, period: 2.4 })], 2.4),
  },
  {
    id: 'shuttle', label: 'Va-et-vient', category: 'Translation', cost: 'high', needs: ['motion.offset'],
    description: 'Va d’un mètre et revient, sans fin. Sur un objet solide, le mouvement est simulé.',
    build: targets => loop([behaviour('course', targets, 'motion.offset', 'slide', { travel: [1, 0, 0], period: 4 })], 4),
  },
  {
    id: 'vibration', label: 'Vibration', category: 'Translation', cost: 'medium', needs: ['motion.offset'],
    description: 'Petits tremblements d’une machine en marche (objets non solides).',
    build: targets => loop([behaviour('vibration', targets, 'motion.offset', 'shake', { amplitude: [0.006, 0.004, 0.006], rate: 12 })], 2),
  },
  {
    id: 'sliding-door', label: 'Porte coulissante', category: 'Mécanismes', cost: 'once', needs: ['motion.offset'],
    description: 'Glisse de sa largeur en une seconde et demie, puis reste ouverte (à déclencher).',
    build: targets => once(targets.map((target, index) => keys(`porte-${index + 1}`, [target], 'motion.offset', [[0, [0, 0, 0]], [1.5, [width(target), 0, 0], 'ease-in-out']])), 1.5),
  },
  {
    id: 'cylinder', label: 'Vérin', category: 'Mécanismes', cost: 'once', needs: ['motion.offset'],
    description: 'Sort, marque un temps, rentre (à déclencher).',
    build: targets => once([keys('tige', targets, 'motion.offset', [[0, [0, 0, 0]], [0.8, [0.5, 0, 0], 'ease-out'], [1.6, [0.5, 0, 0]], [2.4, [0, 0, 0], 'ease-in-out']])], 2.4),
  },
  {
    id: 'lift', label: 'Plateforme élévatrice', category: 'Mécanismes', cost: 'once', needs: ['motion.offset'],
    description: 'Monte d’un mètre et s’y tient (à déclencher). Solide : elle porte le robot.',
    build: targets => once([keys('levage', targets, 'motion.offset', [[0, [0, 0, 0]], [3, [0, 1, 0], 'ease-in-out']])], 3),
  },
  {
    id: 'barrier', label: 'Barrière levante', category: 'Mécanismes', cost: 'once', needs: ['transform.rotation'],
    description: 'Se lève d’un quart de tour autour de son extrémité (à déclencher).',
    build: targets => once(targets.map((target, index) => keys(`lisse-${index + 1}`, [target], 'transform.rotation', [[0, [0, 0, 0]], [1.6, [0, 0, 90], 'ease-in-out']], { pivot: [-width(target) / 2, 0, 0] })), 1.6),
  },
  {
    id: 'scroll', label: 'Défilement de texture', category: 'Matière', cost: 'high', needs: ['uv.offset'],
    description: 'La texture défile à vitesse constante (bande décorative, flux, écran).',
    build: targets => loop([behaviour('defilement', targets, 'uv.offset', 'scroll', { u: 0.25 })], 4),
  },
  {
    id: 'fade-out', label: 'Disparition en fondu', category: 'Matière', cost: 'once', needs: ['material.opacity'],
    description: 'Devient transparent en une seconde, puis n’est plus affiché (à déclencher).',
    build: targets => once([
      keys('opacite', targets, 'material.opacity', [[0, 1], [1, 0, 'ease-in']]),
      keys('visible', targets, 'visible', [[0, true], [1, false]]),
    ], 1),
  },
];

const width = (target: AnimationTarget) => (target as AnimationTarget & { size?: readonly number[] }).size?.[0] ?? 1;

/**
 * Why a preset cannot be played on an entity: none of the properties it writes is available
 * there. Undefined when at least one is.
 */
export function presetRefusal(preset: AnimationPreset, entity: AnimationTarget, linked: boolean): string | undefined {
  let reason: string | undefined;
  for (const property of preset.needs) {
    const refusal = properties[property].unavailable(entity, linked);
    if (refusal === undefined) return undefined;
    reason ??= refusal;
  }
  return reason;
}

export function findPreset(id: string) {
  return animationPresets.find(preset => preset.id === id);
}
