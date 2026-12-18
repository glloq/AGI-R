import { ZZFX_DEFAULTS, ZZFX_PARAMS, ZZFX_RATE, type ZzfxParam } from '../../audio/zzfx';
import { PHYSICS_MATERIALS, type PhysicsMaterialId } from '../../content/physics-materials';

/**
 * Parametric industrial components (chantier audio v2, A5), Lab only: a family (motor, conveyor,
 * cylinder, fan, relay, robot joint, impact) and a few plain controls give the three phases of a
 * machine as ZzFX sounds: « Démarrage » (attack), « Marche » (a loop that joins without a click)
 * and « Arrêt » (release). The author never sees ZzFX's 21 parameters unless they want to (the
 * phases open in the ZzFX designer); the game only keeps the three short arrays.
 */

export type Phase = 'start' | 'run' | 'stop';
export const PHASES: readonly Phase[] = ['start', 'run', 'stop'];
export const PHASE_LABELS: Readonly<Record<Phase, string>> = { start: 'Démarrage', run: 'Marche (en boucle)', stop: 'Arrêt' };

export type ControlValue = number | string;
export interface RangeControl { readonly key: string; readonly label: string; readonly kind: 'range'; readonly low: string; readonly high: string; readonly value: number }
export interface ChoiceControl { readonly key: string; readonly label: string; readonly kind: 'choice'; readonly options: readonly (readonly [string, string])[]; readonly value: string }
export type Control = RangeControl | ChoiceControl;

export type Phases = Partial<Record<Phase, number[]>>;

interface Family {
  readonly label: string;
  /** What it is for, in one line for the author. */
  readonly hint: string;
  readonly controls: readonly Control[];
  readonly make: (values: Readonly<Record<string, ControlValue>>) => Phases;
}

const range = (key: string, label: string, low: string, high: string, value = 0.5): RangeControl => ({ key, label, kind: 'range', low, high, value });

/** The impact materials: the physical materials of the engine (grip and damping give the ring). */
const IMPACT_MATERIALS: readonly (readonly [PhysicsMaterialId, string])[] = [
  ['metal', 'Métal'], ['wood', 'Bois'], ['concrete', 'Béton'], ['plastic', 'Plastique'], ['rubber', 'Caoutchouc'], ['polished', 'Métal poli'], ['gravel', 'Gravier'],
];

/** A sound from the named parameters, the others at ZzFX's defaults; no pitch randomness (a machine repeats). */
function sound(values: Partial<Record<ZzfxParam, number>>): number[] {
  const params = [...ZZFX_DEFAULTS];
  params[1] = 0;
  for (const [name, value] of Object.entries(values)) params[ZZFX_PARAMS.indexOf(name as ZzfxParam)] = value!;
  return params;
}

/**
 * A loop that joins without a click: no attack nor release, a held length of whole cycles of its
 * frequency and of its repeat (tremolo), so the end meets the beginning.
 */
function loop(values: Partial<Record<ZzfxParam, number>> & { frequency: number }, seconds = 1): number[] {
  const repeat = values.repeatTime ?? 0;
  // Whole repeats in the length, then whole cycles of the frequency in it.
  let length = repeat > 0 ? Math.max(1, Math.round(seconds / repeat)) * repeat : seconds;
  const cycles = Math.max(1, Math.round(values.frequency * length));
  const frequency = cycles / length;
  // The length in whole samples of the game's rate.
  length = Math.round(length * ZZFX_RATE) / ZZFX_RATE;
  return sound({ ...values, frequency, attack: 0, decay: 0, release: 0, sustain: length, sustainVolume: 1 });
}

const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
const num = (value: ControlValue | undefined, fallback = 0.5) => typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

export const INDUSTRIAL_FAMILIES = {
  moteur: {
    label: 'Moteur électrique',
    hint: 'Un ronflement qui monte en régime, tient puis retombe.',
    controls: [
      { key: 'taille', label: 'Taille', kind: 'choice', options: [['petit', 'Petit'], ['moyen', 'Moyen'], ['gros', 'Gros']], value: 'moyen' },
      range('regime', 'Régime', 'lent', 'rapide'),
      range('usure', 'Usure', 'neuf', 'fatigué', 0.2),
    ],
    make: values => {
      const base = { petit: 180, moyen: 110, gros: 60 }[values.taille as 'petit'] ?? 110;
      const speed = num(values.regime);
      const wear = num(values.usure, 0.2);
      const frequency = base * lerp(0.8, 1.6, speed);
      const grit = { noise: wear * 0.6, bitCrush: wear * 0.15, shapeCurve: 1.5 };
      return {
        start: sound({ volume: 0.6, frequency: frequency * 0.35, attack: 0.05, sustain: 0.35, release: 0.05, shape: 2, slide: 0, pitchJump: frequency * 0.65, pitchJumpTime: 0.3, ...grit, filter: -1800 }),
        run: loop({ volume: 0.5, frequency, shape: 2, repeatTime: 1 / lerp(4, 14, speed), tremolo: 0.15 + wear * 0.3, ...grit, filter: -1600 }),
        stop: sound({ volume: 0.55, frequency, attack: 0.01, sustain: 0.1, release: 0.6, shape: 2, slide: -0.6 - speed * 0.6, ...grit, filter: -1500 }),
      };
    },
  },
  convoyeur: {
    label: 'Convoyeur',
    hint: 'Un doux frottement de la bande sur ses rouleaux ; la hauteur suit la vitesse du tapis en jeu.',
    controls: [
      range('vitesse', 'Vitesse', 'lent', 'rapide'),
      range('charge', 'Charge', 'à vide', 'chargé', 0.3),
      range('rouleaux', 'Rouleaux', 'silencieux', 'marqués', 0.4),
    ],
    // SONS-2 (greg, 2026-12-18): a soft rub, no more buzzing tone. Filtered noise (shape 4), a
    // gentle low-pass, the rollers only a slow breath of the loudness.
    make: values => {
      const speed = num(values.vitesse);
      const load = num(values.charge, 0.3);
      const rollers = num(values.rouleaux, 0.4);
      const frequency = lerp(50, 80, speed);
      const filter = -lerp(500, 350, load);
      return {
        start: sound({ volume: 0.3, frequency, attack: 0.25, sustain: 0.2, release: 0.15, shape: 4, noise: 1, filter }),
        run: loop({ volume: 0.28, frequency, shape: 4, noise: 1, repeatTime: 1 / lerp(1.5, 4, speed), tremolo: rollers * 0.3, filter }),
        stop: sound({ volume: 0.28, frequency, attack: 0.005, sustain: 0.05, release: 0.5, shape: 4, noise: 1, slide: -0.2, filter }),
      };
    },
  },
  verin: {
    label: 'Vérin',
    hint: 'Le coup de pression au départ, le glissement de la tige, le choc en fin de course.',
    controls: [
      { key: 'type', label: 'Type', kind: 'choice', options: [['pneumatique', 'Pneumatique (air)'], ['hydraulique', 'Hydraulique (huile)']], value: 'pneumatique' },
      range('force', 'Force', 'léger', 'puissant'),
      range('course', 'Course', 'courte', 'longue'),
    ],
    make: values => {
      const air = values.type !== 'hydraulique';
      const force = num(values.force);
      const travel = num(values.course);
      return air ? {
        start: sound({ volume: 0.5 + force * 0.4, frequency: 900, attack: 0.002, decay: 0.02, sustain: 0.04 + travel * 0.1, release: 0.15, shape: 4, sustainVolume: 0.5, filter: 1800, noise: 0.4 }),
        run: loop({ volume: 0.25, frequency: 700, shape: 4, filter: 2200, noise: 0.2 }, 0.5),
        stop: sound({ volume: 0.6 + force * 0.4, frequency: 160 - force * 60, attack: 0.001, decay: 0.03, sustain: 0.01, release: 0.12, shape: 1, sustainVolume: 0.3, noise: 0.4, pitchJump: -40, pitchJumpTime: 0.02 }),
      } : {
        start: sound({ volume: 0.55, frequency: 70 + force * 30, attack: 0.03, sustain: 0.15, release: 0.1, shape: 2, slide: 0.3, filter: -900, tremolo: 0.3, repeatTime: 0.03 }),
        run: loop({ volume: 0.45, frequency: 85 + force * 40, shape: 2, filter: -900, repeatTime: 1 / 22, tremolo: 0.25, noise: 0.1 }),
        stop: sound({ volume: 0.7, frequency: 55 + force * 20, attack: 0.002, decay: 0.05, sustain: 0.02 + travel * 0.05, release: 0.25, shape: 1, sustainVolume: 0.4, filter: -700, noise: 0.2 }),
      };
    },
  },
  ventilation: {
    label: 'Ventilation',
    hint: 'Le souffle d’un ventilateur ou d’une gaine, ses pales et son moteur.',
    controls: [
      { key: 'taille', label: 'Taille', kind: 'choice', options: [['petit', 'Petit'], ['moyen', 'Moyen'], ['gros', 'Gros']], value: 'moyen' },
      range('vitesse', 'Vitesse', 'lente', 'rapide'),
    ],
    make: values => {
      const size = { petit: 1.6, moyen: 1, gros: 0.6 }[values.taille as 'petit'] ?? 1;
      const speed = num(values.vitesse);
      const blades = lerp(3, 18, speed) * size;
      return {
        start: sound({ volume: 0.45, frequency: 120 * size, attack: 0.3, sustain: 0.6, release: 0.05, shape: 4, slide: 0.15, noise: 1, filter: -900 * size, repeatTime: 1 / blades, tremolo: 0.4 }),
        run: loop({ volume: 0.4, frequency: 150 * size, shape: 4, noise: 1, filter: -1000 * size * lerp(0.8, 1.4, speed), repeatTime: 1 / blades, tremolo: 0.3 }),
        stop: sound({ volume: 0.4, frequency: 150 * size, attack: 0.005, sustain: 0.1, release: 1.2, shape: 4, slide: -0.2, noise: 1, filter: -800 * size, repeatTime: 1 / blades, tremolo: 0.4 }),
      };
    },
  },
  relais: {
    label: 'Électronique et relais',
    hint: 'Le claquement d’un relais, le bourdonnement d’un transformateur ou d’un néon.',
    controls: [
      { key: 'type', label: 'Type', kind: 'choice', options: [['relais', 'Relais'], ['contacteur', 'Contacteur'], ['transfo', 'Transformateur']], value: 'relais' },
      range('tension', 'Bourdonnement', 'discret', 'fort', 0.4),
    ],
    make: values => {
      const hum = num(values.tension, 0.4);
      const big = values.type === 'contacteur' ? 1 : values.type === 'transfo' ? 0.7 : 0.3;
      const click = sound({ volume: 0.5 + big * 0.4, frequency: 1800 - big * 900, attack: 0.001, decay: 0.01, sustain: 0.005, release: 0.03 + big * 0.05, shape: 4, sustainVolume: 0.3, filter: 600 });
      return {
        start: click,
        // The mains hum: 100 Hz and its harmonics (a square wave), softened by the filter.
        run: loop({ volume: 0.15 + hum * 0.35, frequency: 100, shape: 5, filter: -400 - hum * 1500, noise: 0.05 }, 0.5),
        stop: sound({ ...Object.fromEntries(ZZFX_PARAMS.map((name, index) => [name, click[index]!])), frequency: (1800 - big * 900) * 0.8 }),
      };
    },
  },
  robot: {
    label: 'Articulation de robot',
    hint: 'Un servomoteur qui part, tourne puis se bloque.',
    controls: [
      range('taille', 'Taille', 'petit', 'gros'),
      range('vitesse', 'Vitesse', 'lente', 'rapide'),
    ],
    make: values => {
      const size = num(values.taille);
      const speed = num(values.vitesse);
      const frequency = lerp(900, 300, size) * lerp(0.8, 1.3, speed);
      return {
        start: sound({ volume: 0.4, frequency: frequency * 0.7, attack: 0.01, sustain: 0.08, release: 0.03, shape: 1, slide: 2, filter: -3000 }),
        run: loop({ volume: 0.3, frequency, shape: 1, modulation: 3 + speed * 6, filter: -3000, noise: 0.1 }, 0.5),
        stop: sound({ volume: 0.4, frequency, attack: 0.001, sustain: 0.04, release: 0.05, shape: 1, slide: -3, pitchJump: -frequency * 0.3, pitchJumpTime: 0.03, filter: -3000 }),
      };
    },
  },
  impact: {
    label: 'Impact',
    hint: 'Un choc ; le matériau est celui du moteur physique (métal, bois…).',
    controls: [
      { key: 'materiau', label: 'Matériau', kind: 'choice', options: IMPACT_MATERIALS, value: 'metal' },
      range('masse', 'Masse', 'légère', 'lourde'),
    ],
    make: values => {
      const id = IMPACT_MATERIALS.some(([key]) => key === values.materiau) ? values.materiau as PhysicsMaterialId : 'metal';
      const physics = PHYSICS_MATERIALS[id];
      const mass = num(values.masse);
      // Hard, undamped materials ring (long, high, tonal); damped ones thud (short, low, noisy).
      const ring = Math.max(0, 1 - physics.damping * 2) * (id === 'metal' || id === 'polished' ? 1 : 0.4);
      const frequency = lerp(lerp(400, 1400, ring), lerp(60, 300, ring), mass);
      return {
        start: sound({ volume: 0.6 + mass * 0.4, frequency, attack: 0.001, decay: 0.02, sustain: 0.01, release: 0.05 + ring * 0.5 + mass * 0.1, shape: ring > 0.5 ? 0 : 1, sustainVolume: 0.5, noise: lerp(1.2, 0.1, ring), pitchJump: -frequency * 0.1, pitchJumpTime: 0.01, filter: ring > 0.5 ? 0 : -2000 }),
      };
    },
  },
} as const satisfies Record<string, Family>;

export type IndustrialFamily = keyof typeof INDUSTRIAL_FAMILIES;
export const INDUSTRIAL_FAMILY_IDS = Object.keys(INDUSTRIAL_FAMILIES) as IndustrialFamily[];

/** The controls of a family at their starting values. */
export function defaultControls(family: IndustrialFamily): Record<string, ControlValue> {
  return Object.fromEntries(INDUSTRIAL_FAMILIES[family].controls.map(control => [control.key, control.value]));
}

/** The phases of a component: each a ZzFX sound in ZzFX's order (full form; the Lab compacts it). */
export function industrialPhases(family: IndustrialFamily, values: Readonly<Record<string, ControlValue>> = defaultControls(family)): Phases {
  return (INDUSTRIAL_FAMILIES[family] as Family).make(values);
}
