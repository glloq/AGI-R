import type { VariantId } from './sound-cues';
import { base64Bytes } from './sound-files';
import type { Entity, Room } from './room';

/**
 * The audio compiler of « Exporter pour le jeu » (chantier audio v2, A6), Studio and Lab only (the
 * game never reaches it, tests/architecture.test.ts): what the export does to the sounds beyond
 * `soundsForPlay` (which keeps only what is heard), and the report of a whole campaign.
 *
 * - Sounds of the bank that are the same sound under several names become one: every use goes to
 *   the first, so the game makes its samples once (`mergeSameSounds`).
 * - The report says, level by level, what the sounds weigh before and after, which kinds of sound
 *   each level needs (the player loads the ZzFX generator or decodes files only for those), and,
 *   across the campaign, the imported files several levels share (a common bank would ship them
 *   once: measured here, not done yet; docs/89 § A6).
 */
type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;
type Variant = NonNullable<Library[VariantId]>;

/** What makes two sounds of the bank the same sound (their name aside). */
export const soundContent = (variant: Variant) => JSON.stringify({ base: variant.base, recipe: variant.recipe, zzfx: variant.zzfx, seed: variant.seed, sample: variant.sample, parts: variant.parts, priority: variant.priority });

/** Groups of the bank's sounds that are the same sound, the first of each kept. */
export function sameSounds(library: Readonly<Partial<Record<VariantId, Variant>>> | undefined): VariantId[][] {
  const groups = new Map<string, VariantId[]>();
  for (const [id, variant] of Object.entries(library ?? {}) as [VariantId, Variant | undefined][]) {
    if (!variant) continue;
    const key = soundContent(variant);
    groups.set(key, [...groups.get(key) ?? [], id]);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

/** Renames the bank's sounds in everything that names them, the renamed ones taken out. */
export function renameSounds(room: Room, rename: ReadonlyMap<string, VariantId>): Room {
  if (!rename.size) return room;
  const to = <T extends string | undefined>(sound: T): T => (sound && rename.get(sound) as T) || sound;
  const record = <R extends Readonly<Partial<Record<string, string>>> | undefined>(value: R): R => value && Object.fromEntries(Object.entries(value).map(([key, sound]) => [key, to(sound)])) as R;
  const settings = room.settings;
  const library = Object.fromEntries(Object.entries(settings?.soundLibrary ?? {}).flatMap(([id, variant]) => rename.has(id) || !variant ? [] : [[id, variant.parts ? { ...variant, parts: variant.parts.map(part => ({ ...part, ref: to(part.ref) })) } : variant]]));
  const entities = room.entities.map(entity => entity.soundCues || entity.soundEvents
    ? { ...entity, ...(entity.soundCues ? { soundCues: record(entity.soundCues) } : {}), ...(entity.soundEvents ? { soundEvents: record(entity.soundEvents) } : {}) } as Entity
    : entity);
  const materialSounds = settings?.materialSounds && Object.fromEntries(Object.entries(settings.materialSounds).map(([family, sounds]) => [family, record(sounds)]));
  return { ...room, entities, settings: { ...settings, soundLibrary: library as Library, ...(settings?.actionSounds ? { actionSounds: record(settings.actionSounds) } : {}), ...(materialSounds ? { materialSounds } : {}) } };
}

/** The level with one sound for each group of the same sound; how many names went. */
export function mergeSameSounds(room: Room): { room: Room; merged: number } {
  const rename = new Map<string, VariantId>();
  for (const [kept, ...others] of sameSounds(room.settings?.soundLibrary)) for (const other of others) rename.set(other, kept!);
  return { room: renameSounds(room, rename), merged: rename.size };
}

/** The sound part of a level: its bank, files, recipes and assignments, and the sound fields of its objects. */
function soundBytes(room: Room) {
  const settings = room.settings;
  const fields = room.entities.map(entity => [entity.soundCues, entity.soundGain, entity.soundReach, entity.soundTransmission, entity.soundPurpose, entity.soundDecor, entity.soundLoop, entity.soundClue, entity.soundEvents]);
  return new TextEncoder().encode(JSON.stringify([settings?.soundLibrary, settings?.soundFiles, settings?.audio, settings?.actionSounds, settings?.materialSounds, fields])).length;
}

/** What a level's sounds need of the player: generated sounds (ZzFX), decoded files, composites. */
export function soundModules(room: Room): ('zzfx' | 'sample' | 'composite')[] {
  const library = Object.values(room.settings?.soundLibrary ?? {});
  return [
    ...(library.some(variant => variant?.zzfx) ? ['zzfx' as const] : []),
    ...(library.some(variant => variant?.sample) ? ['sample' as const] : []),
    ...(library.some(variant => variant?.parts) ? ['composite' as const] : []),
  ];
}

export interface LevelSoundReport {
  readonly id: string;
  /** Bytes of the sound part, in the Studio and in the game. */
  readonly before: number;
  readonly after: number;
  readonly modules: readonly ('zzfx' | 'sample' | 'composite')[];
  /** Imported files kept for the game: their ids and encoded bytes. */
  readonly files: Readonly<Record<string, number>>;
}

export interface CampaignSoundReport {
  readonly levels: readonly LevelSoundReport[];
  /** Imported files several levels play, with the bytes a common bank would save (each shipped once). */
  readonly shared: readonly { readonly id: string; readonly levels: number; readonly saved: number }[];
  readonly before: number;
  readonly after: number;
}

/** The report of a campaign compiled for the game: `played` is each level as the export writes it. */
export function campaignSoundReport(pairs: readonly { readonly source: Room; readonly played: Room }[]): CampaignSoundReport {
  const levels = pairs.map(({ source, played }) => ({
    id: played.id, before: soundBytes(source), after: soundBytes(played), modules: soundModules(played),
    files: Object.fromEntries(Object.entries(played.settings?.soundFiles ?? {}).flatMap(([id, file]) => file ? [[id, base64Bytes(file.data)]] : [])),
  }));
  const uses = new Map<string, { levels: number; bytes: number }>();
  for (const level of levels) for (const [id, bytes] of Object.entries(level.files)) {
    const use = uses.get(id) ?? { levels: 0, bytes };
    use.levels++;
    uses.set(id, use);
  }
  const shared = [...uses].filter(([, use]) => use.levels > 1).map(([id, use]) => ({ id, levels: use.levels, saved: use.bytes * (use.levels - 1) }));
  return { levels, shared, before: levels.reduce((sum, level) => sum + level.before, 0), after: levels.reduce((sum, level) => sum + level.after, 0) };
}
