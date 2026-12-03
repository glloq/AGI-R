import { ease, hash, lerpColor } from './easing';
import type { AnimationValue, ValueType } from './properties';

/**
 * Library of procedural behaviours: each is a pure function of time (seconds since the track
 * started on this target) and of a few parameters. No state, no timer, no random source: the
 * same time gives the same value on every machine, so a behaviour can be scrubbed, replayed and
 * evaluated only when a picture is drawn.
 */
export type ParamValue = number | boolean | string | readonly number[];

export interface BehaviourParam {
  readonly id: string;
  readonly label: string;
  readonly kind: 'number' | 'toggle' | 'color' | 'axis' | 'vec3' | 'choice';
  readonly fallback: ParamValue;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly unit?: string;
  readonly options?: readonly (readonly [string, string])[];
  readonly description?: string;
}

export interface Behaviour {
  readonly id: string;
  readonly label: string;
  readonly category: 'Éclairage' | 'Rotation' | 'Translation' | 'Matière';
  readonly description: string;
  /** Type of the value produced: the behaviour fits every property of this type. */
  readonly type: ValueType;
  readonly params: readonly BehaviourParam[];
  /** Fast, strong flashes with these parameters: replaced by `calm` when animations are reduced. */
  readonly flashing?: (p: Reader) => boolean;
  /** Steady value shown instead of a flashing behaviour (reduced animations). */
  readonly calm?: (p: Reader) => AnimationValue;
  readonly evaluate: (p: Reader, t: number) => AnimationValue;
}

/** Reads a parameter of a track, or the behaviour's fallback when the track does not set it. */
export interface Reader {
  number(id: string): number;
  flag(id: string): boolean;
  text(id: string): string;
  vector(id: string): readonly number[];
}

export function reader(behaviour: Behaviour, params: Readonly<Record<string, ParamValue>>): Reader {
  const read = (id: string) => params[id] ?? behaviour.params.find(param => param.id === id)?.fallback;
  return {
    number: id => { const value = read(id); return typeof value === 'number' ? value : 0; },
    flag: id => read(id) === true,
    text: id => { const value = read(id); return typeof value === 'string' ? value : ''; },
    vector: id => { const value = read(id); return Array.isArray(value) ? value as readonly number[] : [0, 0, 0]; },
  };
}

const seconds = (id: string, label: string, fallback: number, max = 120): BehaviourParam => ({ id, label, kind: 'number', fallback, min: 0.05, max, step: 0.05, unit: 's' });
const level = (id: string, label: string, fallback: number, max = 4): BehaviourParam => ({ id, label, kind: 'number', fallback, min: 0, max, step: 0.05, unit: '×' });
const seed: BehaviourParam = { id: 'seed', label: 'Variante', kind: 'number', fallback: 1, min: 0, max: 999, step: 1, description: 'Change le tirage sans le rendre aléatoire : la même variante donne toujours la même suite.' };
const axis: BehaviourParam = { id: 'axis', label: 'Axe', kind: 'axis', fallback: 'y', options: [['x', 'X'], ['y', 'Y'], ['z', 'Z']] };
const onAxis = (name: string, value: number): [number, number, number] => (name === 'x' ? [value, 0, 0] : name === 'z' ? [0, 0, value] : [0, value, 0]);
const cycle = (t: number, period: number) => { const share = t / period; return share - Math.floor(share); };
const scaled = (vector: readonly number[], share: number) => vector.map(value => value * share);

export const behaviours: readonly Behaviour[] = [
  {
    id: 'blink', label: 'Clignotement', category: 'Éclairage', type: 'number',
    description: 'Alterne deux niveaux à période fixe (voyant, balise, chenillard avec un décalage entre cibles).',
    params: [seconds('period', 'Période', 1), { id: 'duty', label: 'Part allumée', kind: 'number', fallback: 0.5, min: 0.02, max: 0.98, step: 0.01 }, level('low', 'Niveau bas', 0), level('high', 'Niveau haut', 1)],
    flashing: p => p.number('period') < 0.34 && Math.abs(p.number('high') - p.number('low')) > 0.3,
    calm: p => p.number('high'),
    evaluate: (p, t) => (cycle(t, p.number('period')) < p.number('duty') ? p.number('high') : p.number('low')),
  },
  {
    id: 'pulse', label: 'Pulsation', category: 'Éclairage', type: 'number',
    description: 'Monte et descend en douceur entre deux niveaux.',
    params: [seconds('period', 'Période', 2), level('low', 'Niveau bas', 0.2), level('high', 'Niveau haut', 1)],
    flashing: p => p.number('period') < 0.34 && Math.abs(p.number('high') - p.number('low')) > 0.3,
    calm: p => (p.number('low') + p.number('high')) / 2,
    evaluate: (p, t) => p.number('low') + (p.number('high') - p.number('low')) * (1 - Math.cos(2 * Math.PI * t / p.number('period'))) / 2,
  },
  {
    id: 'flicker', label: 'Scintillement', category: 'Éclairage', type: 'number',
    description: 'Niveau tiré au sort à cadence fixe (flamme, ampoule instable). Déterministe.',
    params: [{ id: 'rate', label: 'Cadence', kind: 'number', fallback: 10, min: 1, max: 30, step: 1, unit: 'Hz' }, level('low', 'Niveau bas', 0.55), level('high', 'Niveau haut', 1), seed],
    flashing: p => p.number('rate') > 3 && p.number('high') - p.number('low') > 0.6,
    calm: p => (p.number('low') + p.number('high')) / 2,
    evaluate: (p, t) => p.number('low') + (p.number('high') - p.number('low')) * hash(p.number('seed'), Math.floor(t * p.number('rate'))),
  },
  {
    id: 'neon', label: 'Néon défectueux', category: 'Éclairage', type: 'number',
    description: 'Reste allumé, avec des salves de coupures brèves à intervalles irréguliers.',
    params: [{ id: 'fault', label: 'Fréquence des pannes', kind: 'number', fallback: 0.3, min: 0, max: 1, step: 0.05 }, level('low', 'Niveau en panne', 0.05), level('high', 'Niveau normal', 1), seed],
    flashing: p => p.number('fault') > 0.5,
    calm: p => p.number('high'),
    evaluate: (p, t) => {
      const window = Math.floor(t / 0.8);
      if (hash(p.number('seed'), window) >= p.number('fault')) return p.number('high');
      return hash(p.number('seed') + 7, Math.floor(t * 20)) < 0.5 ? p.number('low') : p.number('high');
    },
  },
  {
    id: 'fade', label: 'Fondu', category: 'Éclairage', type: 'number',
    description: 'Passe d’un niveau à l’autre en un temps donné, puis garde le niveau atteint.',
    params: [level('from', 'Départ', 0), level('to', 'Arrivée', 1), seconds('seconds', 'Durée', 1.5)],
    evaluate: (p, t) => p.number('from') + (p.number('to') - p.number('from')) * ease('smoothstep', t / p.number('seconds')),
  },
  {
    id: 'color-cycle', label: 'Alternance de couleurs', category: 'Éclairage', type: 'color',
    description: 'Alterne deux couleurs, d’un coup ou en fondu.',
    params: [{ id: 'a', label: 'Couleur A', kind: 'color', fallback: '#ff3b30' }, { id: 'b', label: 'Couleur B', kind: 'color', fallback: '#2f7bff' }, seconds('period', 'Période', 1.2), { id: 'smooth', label: 'Fondu', kind: 'toggle', fallback: false }],
    flashing: p => p.number('period') < 0.34,
    calm: p => p.text('a'),
    evaluate: (p, t) => {
      const share = cycle(t, p.number('period'));
      if (!p.flag('smooth')) return share < 0.5 ? p.text('a') : p.text('b');
      return lerpColor(p.text('a'), p.text('b'), (1 - Math.cos(2 * Math.PI * share)) / 2);
    },
  },
  {
    id: 'spin', label: 'Rotation continue', category: 'Rotation', type: 'vec3',
    description: 'Tourne sans fin à vitesse constante (ventilateur, gyrophare, engrenage).',
    params: [axis, { id: 'speed', label: 'Vitesse', kind: 'number', fallback: 90, min: -1440, max: 1440, step: 5, unit: '°/s' }],
    evaluate: (p, t) => onAxis(p.text('axis'), (p.number('speed') * t) % 360),
  },
  {
    id: 'swing', label: 'Oscillation', category: 'Rotation', type: 'vec3',
    description: 'Balance de part et d’autre de la position de repos.',
    params: [axis, { id: 'angle', label: 'Amplitude', kind: 'number', fallback: 30, min: 0, max: 180, step: 1, unit: '°' }, seconds('period', 'Période', 2)],
    evaluate: (p, t) => onAxis(p.text('axis'), p.number('angle') * Math.sin(2 * Math.PI * t / p.number('period'))),
  },
  {
    id: 'index', label: 'Rotation indexée', category: 'Rotation', type: 'vec3',
    description: 'Avance d’un pas, marque un temps d’arrêt, recommence (table tournante, plateau indexé).',
    params: [axis, { id: 'step', label: 'Pas', kind: 'number', fallback: 90, min: -360, max: 360, step: 1, unit: '°' }, seconds('move', 'Durée du pas', 0.6), seconds('dwell', 'Arrêt', 1)],
    evaluate: (p, t) => {
      const period = p.number('move') + p.number('dwell');
      const count = Math.floor(t / period);
      return onAxis(p.text('axis'), ((count + ease('smoothstep', (t - count * period) / p.number('move'))) * p.number('step')) % 360);
    },
  },
  {
    id: 'slide', label: 'Va-et-vient', category: 'Translation', type: 'vec3',
    description: 'Va jusqu’au bout de la course et revient, sans fin (vérin, navette).',
    params: [{ id: 'travel', label: 'Course', kind: 'vec3', fallback: [1, 0, 0], min: -20, max: 20, step: 0.05, unit: 'm' }, seconds('period', 'Aller-retour', 4),
      { id: 'shape', label: 'Allure', kind: 'choice', fallback: 'sine', options: [['sine', 'Douce'], ['linear', 'Constante']] }],
    evaluate: (p, t) => {
      const share = cycle(t, p.number('period'));
      const there = p.text('shape') === 'linear' ? 1 - Math.abs(1 - 2 * share) : (1 - Math.cos(2 * Math.PI * share)) / 2;
      return scaled(p.vector('travel'), there);
    },
  },
  {
    id: 'steps', label: 'Avance par paliers', category: 'Translation', type: 'vec3',
    description: 'Avance d’un pas, s’arrête, et revient au départ après le dernier palier.',
    params: [{ id: 'travel', label: 'Pas', kind: 'vec3', fallback: [0.5, 0, 0], min: -20, max: 20, step: 0.05, unit: 'm' },
      { id: 'count', label: 'Paliers', kind: 'number', fallback: 3, min: 1, max: 32, step: 1 }, seconds('move', 'Durée du pas', 0.6), seconds('dwell', 'Arrêt', 1)],
    evaluate: (p, t) => {
      const period = p.number('move') + p.number('dwell');
      const count = Math.max(1, Math.round(p.number('count')));
      const index = Math.floor(t / period) % (count + 1);
      const share = ease('smoothstep', (t - Math.floor(t / period) * period) / p.number('move'));
      return scaled(p.vector('travel'), index === count ? count * (1 - share) : index + share);
    },
  },
  {
    id: 'shake', label: 'Vibration', category: 'Translation', type: 'vec3',
    description: 'Petits écarts tirés au sort à cadence fixe (machine en marche). Déterministe.',
    params: [{ id: 'amplitude', label: 'Amplitude', kind: 'vec3', fallback: [0.01, 0.01, 0.01], min: 0, max: 0.5, step: 0.005, unit: 'm' },
      { id: 'rate', label: 'Cadence', kind: 'number', fallback: 15, min: 1, max: 30, step: 1, unit: 'Hz' }, seed],
    evaluate: (p, t) => {
      const index = Math.floor(t * p.number('rate'));
      return p.vector('amplitude').map((value, axisIndex) => value * (hash(p.number('seed') + axisIndex * 31, index) * 2 - 1));
    },
  },
  {
    id: 'scroll', label: 'Défilement', category: 'Matière', type: 'vec2',
    description: 'Fait défiler la texture à vitesse constante (bande, flux, écran).',
    params: [{ id: 'u', label: 'Vitesse U', kind: 'number', fallback: 0.25, min: -10, max: 10, step: 0.05, unit: 'tour/s' }, { id: 'v', label: 'Vitesse V', kind: 'number', fallback: 0, min: -10, max: 10, step: 0.05, unit: 'tour/s' }],
    evaluate: (p, t) => [(p.number('u') * t) % 1, (p.number('v') * t) % 1],
  },
  {
    id: 'frames', label: 'Suite d’images', category: 'Matière', type: 'vec2',
    description: 'Parcourt les cases d’une planche d’images (colonnes × lignes) à cadence fixe.',
    params: [{ id: 'columns', label: 'Colonnes', kind: 'number', fallback: 4, min: 1, max: 16, step: 1 }, { id: 'rows', label: 'Lignes', kind: 'number', fallback: 1, min: 1, max: 16, step: 1 },
      { id: 'rate', label: 'Cadence', kind: 'number', fallback: 6, min: 0.5, max: 30, step: 0.5, unit: 'img/s' }],
    evaluate: (p, t) => {
      const columns = Math.max(1, Math.round(p.number('columns')));
      const rows = Math.max(1, Math.round(p.number('rows')));
      const frame = Math.floor(t * p.number('rate')) % (columns * rows);
      return [(frame % columns) / columns, Math.floor(frame / columns) / rows];
    },
  },
];

const byId = new Map(behaviours.map(behaviour => [behaviour.id, behaviour]));
export const behaviour = (id: string): Behaviour | undefined => byId.get(id);

/** Whether a parameter value of a track fits the behaviour's declaration. */
export function validParam(definition: BehaviourParam, value: ParamValue): boolean {
  const inRange = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= (definition.min ?? -Infinity) && n <= (definition.max ?? Infinity);
  switch (definition.kind) {
    case 'number': return inRange(value);
    case 'toggle': return typeof value === 'boolean';
    case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    case 'axis': case 'choice': return typeof value === 'string' && (definition.options ?? []).some(([option]) => option === value);
    case 'vec3': return Array.isArray(value) && value.length === 3 && value.every(inRange);
  }
}
