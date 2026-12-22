import { ACTION_SOUNDS, resolvedActionSound, type ActionSound } from '../../audio/action-sounds';
import { CUE_ASSETS } from '../../audio/cue-assets';
import { isVariant, resolveCue, type SoundKey } from '../../audio/cues';
import { audioCost } from '../../content/resources/audio-cost';
import { AUDIO_PROFILES } from '../../content/audio-profiles';
import { LOOP_RECIPES } from '../../audio/loops';
import { designBudget, designProfileOf, type BudgetedProfile, type DesignProfile } from '../../content/resources/budgets';
import { formatValue, usageState, utilisation, type UsageState } from '../../content/resources/metrics';
import type { Entity, Room } from '../../content/room';
import { soundsForPlay } from '../../content/sound-export';
import { musicBytes } from './music-cost';
import { cuesOf, isSoundSource, soundKindOf } from './source-kind';
import { loopKindOf, playsLoop } from '../../content/sound-loops';

/**
 * What the sounds of a level cost (lot SO-U5), for the line « Sons » of the atelier. Three measures
 * are the level's own (`export.audio`, `export.audio-recipes`, `export.audio-size`); two are first
 * limits of this atelier, to be confirmed on old machines before they join the level's budget:
 * the sounds that repeat without the player, and the voices of the worst moment. Every sound is
 * synthesised: nothing here is a file, a download or decoded memory.
 */
const limit = (ultra: number, low: number, balanced: number, standard: number): Readonly<Record<BudgetedProfile, number>> =>
  ({ 'ultra-low': ultra, 'low-spec': low, balanced, standard });

const loopsOf = AUDIO_PROFILES;
export const SOUND_LIMITS = {
  /** Sources repeated without the player acting: the player's cap of loops sounding at once (A1). */
  continuous: limit(loopsOf['ultra-low'].loops, loopsOf['low-spec'].loops, loopsOf.balanced.loops, loopsOf.standard.loops),
  /** Effect voices at the worst moment (the player mixes 32 at most). */
  voices: limit(16, 24, 32, 32),
  /** Memory of the richest music's instruments (KiB): half of what the profile keeps for all its samples (MUSIQUE-1). */
  music: limit(loopsOf['ultra-low'].pcmBytes / 2048, loopsOf['low-spec'].pcmBytes / 2048, loopsOf.balanced.pcmBytes / 2048, loopsOf.standard.pcmBytes / 2048),
} as const;

export type SoundMeasure = 'continuous' | 'voices' | 'recipes' | 'size' | 'speakers' | 'music' | 'replaced';

export interface SoundBudgetLine {
  readonly id: SoundMeasure;
  readonly label: string;
  /** « 1 / 4 », « 0,8 Kio / 3 Kio », or the count alone when nothing limits it. */
  readonly text: string;
  readonly value: number;
  /** Share of the limit; null when the measure is only counted (or the profile is free). */
  readonly percent: number | null;
  readonly state: UsageState;
  /** What is counted, and what it costs. */
  readonly detail: string;
  /** What to do, with names, once the measure is worth a look. */
  readonly advice?: string;
}

export interface SoundBudget {
  readonly profile: DesignProfile;
  readonly lines: readonly SoundBudgetLine[];
  /** The most loaded measure: the fill of the line. */
  readonly percent: number | null;
  readonly state: UsageState;
  readonly limiting?: SoundBudgetLine;
}

const nameOf = (entity: Entity) => entity.label ?? entity.id;
const few = (names: readonly string[]) => names.length > 3 ? `${names.slice(0, 3).join(', ')}… (${names.length})` : names.join(', ');

/** The layers one sound plays at once: each is a voice of the player. */
export function soundLayers(room: Pick<Room, 'settings'>, key: SoundKey): number {
  if (!isVariant(key)) return (room.settings?.audio?.[key]?.layers ?? CUE_ASSETS[key]).length;
  const variant = room.settings?.soundLibrary?.[key];
  return variant ? (variant.recipe.layers ?? CUE_ASSETS[variant.base]).length : 0;
}

export function soundBudget(room: Room): SoundBudget {
  const profile = designProfileOf(room.settings);
  const free = profile === 'free';
  const heaviest = (entity: Entity) => Math.max(0, ...cuesOf(entity).map(cue => {
    const key = resolveCue(cue, entity.soundCues?.[cue]);
    return key ? soundLayers(room, key) : 0;
  }));
  const sources = room.entities.filter(isSoundSource);
  // Repeated ambiences, and every object with a background noise (SO-U6), mechanism or not (A1).
  // A source at volume 0 holds no voice (a conveyor set silent: SONS-CACHES).
  const continuous = [...new Set([...sources.filter(entity => soundKindOf(room, entity) === 'continuous' && !(entity.mechanism?.type === 'speaker' && entity.mechanism.music)), ...room.entities.filter(playsLoop)])]
    .filter(entity => entity.soundGain !== 0);
  const speakers = sources.filter(entity => entity.mechanism?.type === 'speaker');
  const replaced = sources.filter(entity => entity.mechanism?.type !== 'speaker' && entity.soundCues !== undefined);
  const cost = audioCost(room);
  // What « Exporter pour le jeu » keeps of it (SO-U12): the player loads that, not the Lab's document.
  const played = audioCost(soundsForPlay(room).room);

  // Worst moment: every continuous sound at once, plus the richest sound a gesture can start.
  // A loop holds its noise, and its hum when it has one; the player plays the profile's cap at most.
  const loopVoices = (entity: Entity) => entity.soundEvents?.run && entity.mechanism ? 1 : playsLoop(entity) ? (LOOP_RECIPES[loopKindOf(entity)].hum ? 2 : 1) : 0;
  const held = continuous.reduce((sum, entity) => sum + heaviest(entity) + loopVoices(entity), 0);
  let richest = { layers: 0, name: '' };
  for (const entity of sources) {
    if (continuous.includes(entity)) continue;
    const layers = heaviest(entity);
    if (layers > richest.layers) richest = { layers, name: nameOf(entity) };
  }
  for (const event of Object.keys(ACTION_SOUNDS) as ActionSound[]) {
    const key = resolvedActionSound(room, event);
    const layers = key ? soundLayers(room, key) : 0;
    if (layers > richest.layers) richest = { layers, name: 'une action du robot' };
  }

  // Variants nothing uses: the first thing to remove when the custom sounds run short.
  const used = new Set<string>();
  for (const entity of room.entities) for (const value of Object.values(entity.soundCues ?? {})) if (value) used.add(value);
  for (const value of Object.values(room.settings?.actionSounds ?? {})) if (value) used.add(value);
  const unused = Object.entries(room.settings?.soundLibrary ?? {})
    .flatMap(([id, variant]) => variant && !used.has(id) ? [variant.label] : []);

  // One music plays at a time (MUSIQUE-1): the memory is that of the one with the most instruments.
  const light = profile === 'ultra-low';
  const musics = room.entities.flatMap(entity => entity.mechanism?.type === 'speaker' && entity.mechanism.music && entity.soundGain !== 0
    ? [{ name: nameOf(entity), kib: Math.round(musicBytes(entity.mechanism.music, light) / 1024) }] : []).sort((a, b) => b.kib - a.kib);

  const line = (id: SoundMeasure, label: string, value: number, budget: number | undefined, detail: string, advice: string, unit?: 'KiB'): SoundBudgetLine => {
    const shown = (amount: number) => unit ? formatValue(amount, unit) : String(amount);
    const percent = free ? null : utilisation(value, budget);
    const state: UsageState = free ? 'free' : usageState(percent);
    return { id, label, value, percent, state, detail,
      text: budget === undefined || free ? shown(value) : `${shown(value).replace(/ Kio$/, '')} / ${shown(budget)}`,
      ...(state === 'watch' || state === 'near' || state === 'over' ? { advice } : {}) };
  };
  const own = (limits: Readonly<Record<BudgetedProfile, number>>) => free ? undefined : limits[profile];

  const lines: SoundBudgetLine[] = [
    line('continuous', 'Sons continus', continuous.length, own(SOUND_LIMITS.continuous),
      'Sources répétées sans que le joueur agisse : elles occupent des voix en permanence.',
      `${few(continuous.map(nameOf))} : en retirer une, ou effacer « Répéter toutes les… » pour la jouer une seule fois, ou son « Bruit de fond », ou mettre son volume à 0 (un tapis roulant qui doit se taire). Le jeu n’en joue que ${own(SOUND_LIMITS.continuous) ?? 'quelques-unes'} à la fois, les plus fortes là où est le robot.`),
    line('voices', 'Voix au pire', held + richest.layers, own(SOUND_LIMITS.voices),
      `Estimation : les couches des sons continus (${held}) et celles du son déclenché le plus riche (${richest.layers}${richest.name ? `, ${richest.name}` : ''}). Le lecteur mixe 32 voix d’effets au plus ; au-delà, il coupe les plus anciennes.`,
      'Retirer des couches dans l’éditeur des sons continus, ou réduire leur nombre.'),
    line('recipes', 'Sons personnalisés', cost.recipes, designBudget('export.audio-recipes', profile),
      'Recettes modifiées et variantes du niveau : des données, calculées au déclenchement.',
      unused.length ? `${unused.length === 1 ? 'Variante affectée' : 'Variantes affectées'} à rien : ${few(unused)}. La supprimer libère de la place.`
        : 'Revenir au son d’origine pour une recette peu différente, ou partager une variante entre plusieurs objets.'),
    line('size', 'Taille des réglages', cost.kib, designBudget('export.audio-size', profile),
      `JSON des réglages de son du niveau (recettes, variantes, affectations, portées) : c’est tout ce que le son ajoute au chargement. Le jeu exporté en garde ${formatValue(played.kib, 'KiB')} : sans les variantes affectées à rien ni les réglages sans effet en jeu.`,
      'Une recette de six couches pèse environ 0,6 Kio : alléger les recettes les plus riches ou supprimer une variante.', 'KiB'),
    line('speakers', 'Haut-parleurs', speakers.length, designBudget('export.audio', profile),
      'Haut-parleurs de ZIA et d’ambiance : chacun joue son signal et sa mélodie (12 notes d’annonce au plus à la fois pour tout le niveau).',
      'Réunir deux haut-parleurs voisins, ou donner plus de portée à l’un des deux.'),
    ...(musics.length ? [line('music', 'Musique', musics[0]!.kib, own(SOUND_LIMITS.music),
      `Mémoire des instruments de « ${musics[0]!.name} », fabriqués au premier passage près du haut-parleur. Une seule musique joue à la fois, sur ${light ? 8 : 16} voix qui s’ajoutent à celles des effets.`,
      'Donner le même instrument à deux pistes, ou retirer une piste : chaque instrument pèse par octave jouée.', 'KiB')] : []),
    line('replaced', 'Objets au son remplacé', replaced.length, undefined,
      `Objets dont un son d’interaction n’est pas celui d’origine${replaced.length ? ` (${few(replaced.map(nameOf))})` : ''}. Sans limite : ils ne pèsent que dans la taille des réglages.`, ''),
  ];
  const limiting = lines.reduce<SoundBudgetLine | undefined>((worst, item) =>
    item.percent !== null && (worst?.percent ?? -1) < item.percent ? item : worst, undefined);
  const percent = limiting?.percent ?? null;
  return { profile, lines, percent, state: free ? 'free' : usageState(percent), ...(limiting ? { limiting } : {}) };
}
