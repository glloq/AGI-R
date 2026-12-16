import { seededRandom, ZZFX_DEFAULTS, ZZFX_PARAMS, type ZzfxParam } from '../../audio/zzfx';

/**
 * What the Lab's ZzFX designer needs beside the generator (chantier audio v2, A3), Lab only: the
 * range and label of each parameter, presets drawn by family, mutations that respect locked
 * parameters, and the compact form a level keeps (defaults as null, trailing ones dropped).
 */
export type ZzfxValues = number[];

export interface ParamInfo {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly group: 'Volume' | 'Enveloppe' | 'Forme' | 'Hauteur' | 'Modulation' | 'Effets';
  readonly unit?: string;
}

export const PARAM_INFO: Readonly<Record<ZzfxParam, ParamInfo>> = {
  volume: { label: 'Volume', min: 0, max: 2, step: 0.01, group: 'Volume' },
  randomness: { label: 'Hasard de hauteur', min: 0, max: 0.3, step: 0.01, group: 'Volume' },
  frequency: { label: 'Fréquence', min: 20, max: 4000, step: 1, group: 'Hauteur', unit: 'Hz' },
  attack: { label: 'Attaque', min: 0, max: 0.5, step: 0.005, group: 'Enveloppe', unit: 's' },
  sustain: { label: 'Tenue', min: 0, max: 1, step: 0.01, group: 'Enveloppe', unit: 's' },
  release: { label: 'Relâchement', min: 0, max: 1.5, step: 0.01, group: 'Enveloppe', unit: 's' },
  shape: { label: 'Forme d’onde', min: 0, max: 5, step: 1, group: 'Forme' },
  shapeCurve: { label: 'Courbure', min: 0, max: 5, step: 0.05, group: 'Forme' },
  slide: { label: 'Glissement', min: -10, max: 10, step: 0.1, group: 'Hauteur' },
  deltaSlide: { label: 'Accélération du glissement', min: -5, max: 5, step: 0.1, group: 'Hauteur' },
  pitchJump: { label: 'Saut de fréquence', min: -1000, max: 1000, step: 1, group: 'Hauteur', unit: 'Hz' },
  pitchJumpTime: { label: 'Moment du saut', min: 0, max: 0.5, step: 0.005, group: 'Hauteur', unit: 's' },
  repeatTime: { label: 'Répétition', min: 0, max: 0.5, step: 0.005, group: 'Modulation', unit: 's' },
  noise: { label: 'Bruit', min: 0, max: 3, step: 0.05, group: 'Modulation' },
  modulation: { label: 'Modulation', min: -50, max: 50, step: 0.5, group: 'Modulation', unit: 'Hz' },
  bitCrush: { label: 'Bitcrusher', min: 0, max: 1, step: 0.01, group: 'Effets' },
  delay: { label: 'Écho', min: 0, max: 0.3, step: 0.005, group: 'Effets', unit: 's' },
  sustainVolume: { label: 'Volume tenu', min: 0, max: 1, step: 0.01, group: 'Enveloppe' },
  decay: { label: 'Déclin', min: 0, max: 0.5, step: 0.005, group: 'Enveloppe', unit: 's' },
  tremolo: { label: 'Trémolo', min: 0, max: 1, step: 0.01, group: 'Modulation' },
  filter: { label: 'Filtre (− passe-bas, + passe-haut)', min: -4000, max: 4000, step: 10, group: 'Effets', unit: 'Hz' },
};

export const SHAPE_LABELS = ['Sinus', 'Triangle', 'Scie', 'Tangente', 'Bruit', 'Carré'] as const;

/** Every parameter with its value or default (the designer's working form). */
export function fullParams(params: readonly (number | null | undefined)[] | undefined): ZzfxValues {
  return ZZFX_DEFAULTS.map((value, index) => {
    const own = params?.[index];
    return typeof own === 'number' && Number.isFinite(own) ? own : value;
  });
}

/** 4 significant digits: enough for the ear, short in the level's JSON. */
const tidy = (value: number) => Number(value.toPrecision(4));

/** The form a level keeps (A6): defaults as null, trailing defaults dropped, values tidied. */
export function compactParams(params: readonly number[]): (number | null)[] {
  const compact = params.map((value, index) => Math.abs(value - ZZFX_DEFAULTS[index]!) < 1e-9 ? null : tidy(value));
  while (compact.length && compact.at(-1) === null) compact.pop();
  return compact;
}

/** ZzFX's own text, to paste in another ZzFX tool: `zzfx(...[1,.05,220,…])`. */
export function zzfxCode(params: readonly (number | null)[]) {
  return `zzfx(...[${params.map(value => value === null ? '' : String(value).replace(/^0\./, '.').replace(/^-0\./, '-.')).join(',')}])`;
}

/** The parameters of a ZzFX text pasted from elsewhere (`zzfx(...[…])` or `[…]`), or undefined. */
export function parseZzfxCode(text: string): (number | null)[] | undefined {
  const match = /\[([^\]]*)\]/.exec(text);
  if (!match) return undefined;
  const items = match[1]!.split(',').map(item => item.trim());
  if (items.length > ZZFX_PARAMS.length) return undefined;
  const values = items.map(item => item === '' ? null : Number(item));
  if (values.some(value => value !== null && !Number.isFinite(value))) return undefined;
  return values;
}

const clamp = (value: number, info: ParamInfo) => Math.min(info.max, Math.max(info.min, value));

/** A family of sounds the designer draws presets from. */
export interface PresetFamily {
  readonly id: string;
  readonly label: string;
  readonly draw: (random: () => number) => Partial<Record<ZzfxParam, number>>;
}

const between = (random: () => number, low: number, high: number) => low + (high - low) * random();
const pick = <T>(random: () => number, items: readonly T[]) => items[Math.floor(random() * items.length)]!;

export const PRESET_FAMILIES: readonly PresetFamily[] = [
  { id: 'bip', label: 'Bip', draw: r => ({ frequency: between(r, 500, 1800), attack: 0, sustain: between(r, 0.02, 0.08), release: between(r, 0.03, 0.12), shape: pick(r, [0, 1, 5]) }) },
  { id: 'relais', label: 'Clic, relais', draw: r => ({ volume: 1.2, frequency: between(r, 900, 2500), attack: 0, sustain: 0.005, release: between(r, 0.01, 0.04), shape: pick(r, [4, 5]), noise: between(r, 0.2, 1), bitCrush: between(r, 0, 0.2) }) },
  { id: 'impact', label: 'Impact', draw: r => ({ volume: 1.5, frequency: between(r, 50, 160), attack: 0, sustain: between(r, 0.01, 0.05), release: between(r, 0.15, 0.4), shape: 4, noise: between(r, 0.5, 1.5), slide: between(r, -2, 0), filter: -between(r, 600, 2000) }) },
  { id: 'electrique', label: 'Électrique', draw: r => ({ frequency: between(r, 80, 300), attack: 0.01, sustain: between(r, 0.1, 0.3), release: 0.1, shape: pick(r, [2, 5]), modulation: between(r, 10, 40), bitCrush: between(r, 0.1, 0.4), tremolo: between(r, 0.2, 0.6), repeatTime: between(r, 0.02, 0.06) }) },
  { id: 'souffle', label: 'Souffle, vapeur', draw: r => ({ volume: 0.7, frequency: between(r, 200, 900), attack: between(r, 0.02, 0.1), sustain: between(r, 0.2, 0.6), release: between(r, 0.2, 0.5), shape: 4, noise: between(r, 1, 2.5), filter: between(r, 600, 2500) }) },
  { id: 'alarme', label: 'Alarme', draw: r => ({ frequency: between(r, 500, 1000), attack: 0.01, sustain: between(r, 0.3, 0.6), release: 0.1, shape: pick(r, [1, 5]), repeatTime: between(r, 0.1, 0.25), pitchJump: between(r, 150, 400), pitchJumpTime: 0.05, tremolo: 0.1 }) },
  { id: 'moteur', label: 'Moteur, servo', draw: r => ({ volume: 0.8, frequency: between(r, 40, 120), attack: between(r, 0.05, 0.2), sustain: between(r, 0.4, 0.9), release: 0.3, shape: pick(r, [2, 3]), slide: between(r, 0, 1.5), modulation: between(r, 3, 12), noise: between(r, 0, 0.4), filter: -between(r, 800, 2000) }) },
  { id: 'laser', label: 'Tir, laser', draw: r => ({ frequency: between(r, 600, 1500), attack: 0, sustain: between(r, 0.02, 0.08), release: between(r, 0.1, 0.25), shape: pick(r, [1, 2, 5]), slide: -between(r, 2, 8), deltaSlide: between(r, -1, 0) }) },
  { id: 'saut', label: 'Saut, montée', draw: r => ({ frequency: between(r, 200, 500), attack: 0, sustain: between(r, 0.05, 0.12), release: 0.1, shape: pick(r, [0, 1]), slide: between(r, 2, 8) }) },
  { id: 'explosion', label: 'Explosion', draw: r => ({ volume: 1.6, frequency: between(r, 40, 100), attack: 0.01, sustain: between(r, 0.1, 0.3), release: between(r, 0.5, 1), shape: 4, noise: between(r, 1.5, 3), decay: 0.1, sustainVolume: 0.6, filter: -between(r, 400, 1200) }) },
  { id: 'defaut', label: 'Défaut électronique', draw: r => ({ frequency: between(r, 300, 1500), attack: 0, sustain: between(r, 0.1, 0.3), release: 0.05, shape: 5, shapeCurve: between(r, 0.2, 0.8), bitCrush: between(r, 0.3, 0.8), pitchJump: between(r, -600, 600), pitchJumpTime: between(r, 0.02, 0.08), repeatTime: between(r, 0.03, 0.08) }) },
];

/** A preset of `family`, the same for the same seed (A3: deterministic). */
export function presetOf(family: PresetFamily, seed: number): ZzfxValues {
  const values = fullParams([]);
  values[1] = 0; // no randomness by default: the level's sound is the one heard in the Lab
  const drawn = family.draw(seededRandom(seed));
  ZZFX_PARAMS.forEach((name, index) => {
    const value = drawn[name];
    if (value !== undefined) values[index] = clamp(value, PARAM_INFO[name]);
  });
  return values.map(tidy);
}

export const MUTATIONS = {
  legere: { label: 'Légère', chance: 0.3, spread: 0.05, shape: 0 },
  moyenne: { label: 'Moyenne', chance: 0.5, spread: 0.15, shape: 0.05 },
  importante: { label: 'Importante', chance: 0.8, spread: 0.4, shape: 0.2 },
} as const;
export type MutationStrength = keyof typeof MUTATIONS;

/**
 * `params` changed a little, more or much: each parameter not `locked` moves by a share of its
 * range, the frequency on a musical scale; the wave's shape only for the strong ones.
 */
export function mutate(params: readonly number[], strength: MutationStrength, locked: ReadonlySet<ZzfxParam>, seed: number): ZzfxValues {
  const random = seededRandom(seed);
  const { chance, spread, shape } = MUTATIONS[strength];
  return params.map((value, index) => {
    const name = ZZFX_PARAMS[index]!;
    const info = PARAM_INFO[name];
    if (locked.has(name)) return value;
    if (name === 'shape') return random() < shape ? Math.floor(random() * 6) : value;
    if (random() >= chance) return value;
    if (name === 'frequency') return tidy(clamp(value * 2 ** ((random() * 2 - 1) * spread * 4), info));
    // A parameter at 0 stays an effect off, unless the mutation is strong.
    if (value === 0 && strength !== 'importante') return value;
    return tidy(clamp(value + (random() * 2 - 1) * spread * (info.max - info.min), info));
  });
}

/** Favourites of the author (this browser only, never in a level). */
const FAVOURITES_KEY = 'agi-r.sons.zzfx-favoris';
export interface Favourite { readonly label: string; readonly params: (number | null)[]; readonly seed?:number }

export function readFavourites(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Favourite[] {
  try {
    const raw = JSON.parse(storage?.getItem(FAVOURITES_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((item): item is Favourite => typeof item?.label === 'string' && Array.isArray(item.params)).slice(0, 40) : [];
  } catch {
    return [];
  }
}

export function saveFavourite(favourite: Favourite, storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage) {
  const list = [favourite, ...readFavourites(storage).filter(item => item.label !== favourite.label)].slice(0, 40);
  try { storage?.setItem(FAVOURITES_KEY, JSON.stringify(list)); } catch { /* storage full or refused */ }
  return list;
}
