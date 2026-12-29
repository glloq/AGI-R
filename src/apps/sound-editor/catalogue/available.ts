import type { Room } from '../../../content/room';
import { CUES, isVariant, type Cue, type SoundKey, type VariantId } from '../../../audio/cues';
import { GAGS, knockSettings } from '../../../audio/impacts';
import type { MetalShape } from '../../../audio/matter';
import { ZZFX_RATE, zzfxLength } from '../../../audio/zzfx';
import { SOUND_FAMILIES, SOUND_FAMILY_LABELS } from '../../../content/material-sounds';
import { soundContent } from '../../../content/sound-compile';
import { soundDependencies } from '../../../content/sound-bank';
import { compactParams } from '../zzfx-presets';
import { INDUSTRIAL_FAMILIES, INDUSTRIAL_FAMILY_IDS, industrialPhases, PHASE_LABELS, PHASES } from '../industrial';
import { references } from '../sound-diagnostic';
import { partsSeconds, soundSeconds } from '../sound-seconds';
import { COMPOSITIONS } from './compositions';
import { variant, variantId } from './model';
import { buildRecipes } from './recipes';
import { CATEGORIES, normalize, type Category } from './taxonomy';

/**
 * Every sound an author can use (lot SONS-8, docs/148), whatever made it: the level's, the
 * engine's, the ZzFX bank of the « Atelier ZzFX », the knocks of the materials, R-01's gags, the
 * phases of the machines and the ready compositions. Lab only: a sound enters the level (and the
 * game) when something plays it, with the sounds it is made of and nothing else.
 */
export type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;
type Variant = NonNullable<Library[VariantId]>;

export const ORIGINS = {
  level: 'Dans ce niveau', engine: 'Sons du moteur', knocks: 'Chocs des matières', gags: 'Gags de R-01', machines: 'Machines, phase par phase',
} as const;
export type SoundGroup = keyof typeof ORIGINS | Category;
/** The order of the library: what the level already has, then the engine's, then the bank by family. */
export const SOUND_GROUPS: readonly SoundGroup[] = ['level', 'engine', 'IMP', 'knocks', 'gags', 'ROB', 'MAC', 'machines', 'MEC', 'ACC', 'ELE', 'PNE', 'MAT', 'DIG', 'SIG', 'OPT', 'AMB', 'COM', 'PAR'];
export const groupLabel = (group: SoundGroup) => group in ORIGINS ? ORIGINS[group as keyof typeof ORIGINS] : CATEGORIES[group as Category];

/** The metals beside the sheet, which « Choc · Métal » is. */
const METAL_CHOICES: readonly (readonly [MetalShape, string])[] = [['hollow', 'creux'], ['tube', 'tube'], ['solid', 'plein']];

export interface AvailableSound {
  readonly key: SoundKey;
  readonly label: string;
  readonly group: SoundGroup;
  /** How many sounds it puts together: 0 for a simple sound. */
  readonly parts: number;
  readonly seconds: number;
  /** Made of samples: it can turn in a loop (the rolling noise of a floor). */
  readonly loops: boolean;
  readonly words: string;
  /** What it adds to the level when used: itself and the sounds it plays. Empty when already there. */
  readonly variants: Library;
}

const PLAIN = { pitch: 1, gain: 1 };
const wordsOf = (...parts: readonly string[]) => normalize(parts.join(' '));

function ready(id: VariantId, group: SoundGroup, own: Variant, words: readonly string[], seconds: number, extra: Library = {}): AvailableSound {
  return { key: id, label: own.label, group, parts: own.parts?.length ?? 0, seconds, loops: !!own.zzfx || !!own.sample,
    words: wordsOf(own.label, groupLabel(group), own.parts ? 'compose' : 'simple', ...words), variants: { ...extra, [id]: own } };
}

let bank: readonly AvailableSound[] | undefined;
/** The sounds ready to use that no level needs to hold; built once. */
export function readySounds(): readonly AvailableSound[] {
  if (bank) return bank;
  const recipes = buildRecipes();
  const byId = new Map(recipes.map(entry => [entry.id, entry]));
  const bare = (own: Library) => ({ settings: { soundLibrary: own } }) as Room;
  bank = [
    ...recipes.map(entry => ready(variantId(entry), entry.category, variant(entry), [entry.subcategory, ...entry.tags], entry.seconds)),
    ...COMPOSITIONS.map(composition => {
      const extra: Library = {};
      const parts = composition.parts.map(part => {
        const entry = byId.get(`z-${part.ref}`);
        if (!entry) throw new Error(`Recette introuvable : ${part.ref}`);
        extra[variantId(entry)] = variant(entry);
        return { ...part, ref: variantId(entry) };
      });
      return ready(`son-pret-${composition.id}`, composition.category, { label: composition.label, base: composition.base, recipe: PLAIN, parts }, [], partsSeconds(bare(extra), parts), extra);
    }),
    ...SOUND_FAMILIES.map(family => {
      const own: Variant = { label: `Choc · ${SOUND_FAMILY_LABELS[family]}`, base: 'thud', recipe: tidyRecipe(knockSettings(family)) };
      return ready(`son-choc-${family}`, 'knocks', own, ['matiere impact', family], soundSeconds(bare({ 'son-x': own }), 'son-x'));
    }),
    ...METAL_CHOICES.map(([metal, label]) => {
      const own: Variant = { label: `Choc · Métal, ${label}`, base: 'thud', recipe: tidyRecipe(knockSettings('metal', 1, { metal })) };
      return ready(`son-choc-metal-${metal}`, 'knocks', own, ['matiere impact', 'metal'], soundSeconds(bare({ 'son-x': own }), 'son-x'));
    }),
    ...GAGS.map(gag => {
      const own: Variant = { label: `Gag · ${gag.name}`, base: 'thud', recipe: tidyRecipe({ ...PLAIN, layers: gag.layers }) };
      return ready(`son-gag-${gag.name}`, 'gags', own, ['robot comique choc'], soundSeconds(bare({ 'son-x': own }), 'son-x'));
    }),
    ...INDUSTRIAL_FAMILY_IDS.flatMap(family => {
      const phases = industrialPhases(family);
      return PHASES.flatMap(phase => {
        const params = phases[phase];
        if (!params) return [];
        const zzfx = compactParams(params);
        const own: Variant = { label: `${INDUSTRIAL_FAMILIES[family].label} · ${PHASE_LABELS[phase]}`, base: phase === 'stop' ? 'door-close' : phase === 'run' ? 'lift' : 'door-open', recipe: PLAIN, zzfx };
        return [ready(`son-machine-${family}-${phase}`, 'machines', own, ['machine boucle', INDUSTRIAL_FAMILIES[family].hint], zzfxLength(zzfx) / ZZFX_RATE)];
      });
    }),
  ];
  return bank;
}

/** A plain copy of an engine recipe, as a level writes it. */
const tidyRecipe = (recipe: object) => JSON.parse(JSON.stringify(recipe)) as Variant['recipe'];

/** The sounds that need no loading: the level's own and the engine's. */
export function levelSounds(room: Room, labels: Readonly<Record<Cue, string>>): AvailableSound[] {
  const own = Object.entries(room.settings?.soundLibrary ?? {}) as [VariantId, Variant | undefined][];
  return [
    ...own.flatMap(([key, value]) => {
      if (!value) return [];
      const file = value.sample ? room.settings?.soundFiles?.[value.sample] : undefined;
      return [{ key, label: value.label, group: 'level' as const, parts: value.parts?.length ?? 0, seconds: soundSeconds(room, key), loops: !!value.zzfx || !!value.sample,
        words: wordsOf(value.label, ORIGINS.level, value.parts ? 'compose' : 'simple', value.zzfx ? 'zzfx' : value.sample ? 'importe' : 'variante', ...(file?.tags ?? []), file?.credit?.author ?? '', file?.label ?? ''), variants: {} }];
    }),
    ...CUES.map(cue => ({ key: cue, label: labels[cue], group: 'engine' as const, parts: 0, seconds: soundSeconds(room, cue), loops: false, words: wordsOf(labels[cue], ORIGINS.engine, 'simple'), variants: {} })),
  ];
}

/** An engine sound as a sound of the level, where the level only names its own (materials, objects). */
export function engineAsVariant(room: Room, cue: Cue, label: string): { id: VariantId; own: Variant } {
  return { id: `son-moteur-${cue}`, own: { label, base: cue, recipe: tidyRecipe(room.settings?.audio?.[cue] ?? PLAIN) } };
}

/**
 * The level with these sounds in its library, and the name `key` has there: a sound already in it
 * is used as it is; one the author changed under the same name is kept, the original beside it.
 */
export function addSounds(room: Room, key: VariantId, variants: Library): { room: Room; key: VariantId } {
  const library: Library = { ...room.settings?.soundLibrary };
  const names = new Map<string, VariantId>();
  const add = (id: VariantId): VariantId => {
    const known = names.get(id);
    if (known) return known;
    const source = variants[id];
    if (!source) return id;
    const own: Variant = source.parts ? { ...source, parts: source.parts.map(part => isVariant(part.ref) ? { ...part, ref: add(part.ref) } : part) } : source;
    let name = id;
    for (let turn = 2; library[name] && soundContent(library[name]!) !== soundContent(own); turn++) name = `${id}-${turn}`;
    library[name] ??= own;
    names.set(id, name);
    return name;
  };
  const name = add(key);
  return { room: { ...room, settings: { ...room.settings, soundLibrary: library } }, key: name };
}

const READY = /^son-(ucs-z|pret|choc|gag|machine|moteur)-/;
/**
 * The level without the ready sound `key` once nothing plays it (another took its place), nor the
 * sounds it alone played. A sound the author changed, made or imported always stays.
 */
export function dropUnusedReady(room: Room, key: VariantId): Room {
  const library: Library = { ...room.settings?.soundLibrary };
  const used = references(room);
  const originals: Library = Object.assign({}, ...readySounds().map(sound => sound.variants)) as Library;
  let dropped = false;
  for (const id of soundDependencies(library, [key])) {
    const own = library[id];
    if (!own || used.has(id) || !READY.test(id)) continue;
    const original = originals[id];
    if (!id.startsWith('son-moteur-') && (!original || soundContent(original) !== soundContent(own))) continue;
    delete library[id];
    dropped = true;
  }
  if (!dropped) return room;
  const settings = { ...room.settings, soundLibrary: library };
  if (!Object.keys(library).length) delete (settings as { soundLibrary?: Library }).soundLibrary;
  return { ...room, settings };
}

