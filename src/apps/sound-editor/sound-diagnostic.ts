import { isVariant, type VariantId } from '../../audio/cues';
import { zzfxLength } from '../../audio/zzfx';
import { audioProfileOf, type AudioProfile } from '../../content/audio-profiles';
import { designProfileOf } from '../../content/resources/profile';
import { audioCost } from '../../content/resources/audio-cost';
import { componentKind, type SoundComponentKind } from '../../content/sound-bank';
import { base64Bytes } from '../../content/sound-files';
import { soundsForPlay } from '../../content/sound-export';
import type { Entity, Room } from '../../content/room';

/**
 * The « Diagnostic » space of the atelier Sons (chantier audio v2, A8), Lab only: what the level's
 * sounds cost (bank, files, samples in memory, loops against the profile's caps, what the game
 * receives), what to look at, and « Optimiser le niveau »: changes the author picks, seen before
 * and after, made through the editor (Ctrl+Z takes them back).
 */
type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;
type Variant = NonNullable<Library[VariantId]>;

export interface SoundReport {
  readonly profile: AudioProfile;
  readonly kinds: Readonly<Record<SoundComponentKind, number>>;
  readonly files: number;
  /** Encoded bytes of the imported files. */
  readonly fileBytes: number;
  /** Samples the game makes or decodes at the level's start (float32), against the profile's cache. */
  readonly pcmBytes: number;
  /** Objects that may sound continuously, against the loops the profile plays at once. */
  readonly loops: number;
  /** Bytes of the level's JSON, and of what « Exporter pour le jeu » keeps of its sounds. */
  readonly documentBytes: number;
  readonly playedBytes: number;
  /** Sounds of the bank nothing plays, files no sound plays. */
  readonly unused: readonly VariantId[];
  readonly unusedFiles: readonly string[];
  /** Sounds of the bank that are the same sound under several names (the first is kept). */
  readonly duplicates: readonly (readonly VariantId[])[];
  /** What to look at, in French, most important first. */
  readonly advice: readonly string[];
}

const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;

/** Everything that names a sound of the bank in the level (assignments, phases, actions, composites). */
function references(room: Room): Set<string> {
  const used = new Set<string>();
  for (const sound of Object.values(room.settings?.actionSounds ?? {})) if (sound?.startsWith('son-')) used.add(sound);
  for (const entity of room.entities) {
    for (const sound of Object.values(entity.soundCues ?? {})) if (sound?.startsWith('son-')) used.add(sound);
    for (const sound of Object.values(entity.soundEvents ?? {})) if (sound) used.add(sound);
  }
  // Through composites: a sound a used composite plays is used.
  const library = room.settings?.soundLibrary ?? {};
  const visit = (id: string) => { for (const part of library[id as VariantId]?.parts ?? []) if (isVariant(part.ref) && !used.has(part.ref)) { used.add(part.ref); visit(part.ref); } };
  for (const id of [...used]) visit(id);
  return used;
}

/** What makes two sounds of the bank the same sound (their name aside). */
const contentOf = (variant: Variant) => JSON.stringify({ base: variant.base, recipe: variant.recipe, zzfx: variant.zzfx, seed: variant.seed, sample: variant.sample, parts: variant.parts, priority: variant.priority });

export function soundReport(room: Room): SoundReport {
  const profile = audioProfileOf(designProfileOf(room.settings));
  const library = room.settings?.soundLibrary ?? {};
  const files = room.settings?.soundFiles ?? {};
  const kinds: Record<SoundComponentKind, number> = { synth: 0, zzfx: 0, sample: 0, composite: 0 };
  let pcmBytes = 0;
  const groups = new Map<string, VariantId[]>();
  for (const [id, variant] of Object.entries(library) as [VariantId, Variant | undefined][]) {
    if (!variant) continue;
    kinds[componentKind(variant)]++;
    if (variant.zzfx) pcmBytes += zzfxLength(variant.zzfx) * 4;
    const key = contentOf(variant);
    groups.set(key, [...groups.get(key) ?? [], id]);
  }
  const fileBytes = Object.values(files).reduce((sum, file) => sum + (file ? base64Bytes(file.data) : 0), 0);
  // A file is decoded once, whatever the sounds that play it.
  for (const file of Object.values(files)) if (file) pcmBytes += Math.round(file.seconds * (file.rate ?? 48000)) * 4;
  const used = references(room);
  const unused = (Object.keys(library) as VariantId[]).filter(id => !used.has(id));
  const playing = new Set(Object.entries(library).flatMap(([id, variant]) => used.has(id) && variant?.sample ? [variant.sample] : []));
  const unusedFiles = Object.keys(files).filter(id => !playing.has(id as never));
  const duplicates = [...groups.values()].filter(group => group.length > 1);
  const loops = audioCost(room).loops;
  const documentBytes = bytesOf(room);
  const playedBytes = bytesOf(soundsForPlay(room).room);
  const advice: string[] = [];
  if (pcmBytes > profile.pcmBytes) advice.push(`Les sons générés et importés occupent ${mib(pcmBytes)} en mémoire, plus que les ${mib(profile.pcmBytes)} du profil : les moins récents seront refaits à la demande. Raccourcissez ou baissez la fréquence des plus longs.`);
  if (loops > profile.loops) advice.push(`${loops} objets font un son continu ; le profil en joue ${profile.loops} à la fois, les plus forts près du robot. Ce n’est un problème que si plus de ${profile.loops} s’entendent au même endroit.`);
  if (duplicates.length) advice.push(`${duplicates.length} son${duplicates.length > 1 ? 's' : ''} en double sous un autre nom : « Optimiser le niveau » les réunit.`);
  if (unused.length) advice.push(`${unused.length} son${unused.length > 1 ? 's' : ''} de la bibliothèque ne ${unused.length > 1 ? 'sont joués' : 'est joué'} nulle part (gardés dans le niveau, retirés à l’export).`);
  if (unusedFiles.length) advice.push(`${unusedFiles.length} fichier${unusedFiles.length > 1 ? 's' : ''} importé${unusedFiles.length > 1 ? 's' : ''} sans son qui ${unusedFiles.length > 1 ? 'les' : 'le'} joue (${kib(Object.entries(files).filter(([id]) => unusedFiles.includes(id)).reduce((sum, [, file]) => sum + (file ? base64Bytes(file.data) : 0), 0))}).`);
  if (!advice.length) advice.push('Rien à signaler : les sons tiennent dans le profil du niveau.');
  return { profile, kinds, files: Object.keys(files).length, fileBytes, pcmBytes, loops, documentBytes, playedBytes, unused, unusedFiles, duplicates, advice };
}

export const kib = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio`;
export const mib = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mio`;

export interface OptimizeChoices {
  /** One sound for each group of the same sound under several names, every use moved to it. */
  readonly duplicates: boolean;
  /** Sounds of the bank nothing plays and files no sound plays, taken out of the level. */
  readonly unused: boolean;
}

/** Renames the bank's sounds in everything that names them. */
function renamed(room: Room, rename: ReadonlyMap<string, VariantId>): Room {
  if (!rename.size) return room;
  const to = <T extends string | undefined>(sound: T): T => (sound && rename.get(sound) as T) || sound;
  const record = <R extends Readonly<Partial<Record<string, string>>> | undefined>(value: R): R => value && Object.fromEntries(Object.entries(value).map(([key, sound]) => [key, to(sound)])) as R;
  const settings = room.settings;
  const library = Object.fromEntries(Object.entries(settings?.soundLibrary ?? {}).flatMap(([id, variant]) => rename.has(id) || !variant ? [] : [[id, variant.parts ? { ...variant, parts: variant.parts.map(part => ({ ...part, ref: to(part.ref) })) } : variant]]));
  const entities = room.entities.map(entity => entity.soundCues || entity.soundEvents ? { ...entity, ...(entity.soundCues ? { soundCues: record(entity.soundCues) } : {}), ...(entity.soundEvents ? { soundEvents: record(entity.soundEvents) } : {}) } as Entity : entity);
  return { ...room, entities, settings: { ...settings, soundLibrary: library as Library, ...(settings?.actionSounds ? { actionSounds: record(settings.actionSounds) } : {}) } };
}

/** The level with the chosen changes, and what they took out. */
export function optimizeSounds(room: Room, choices: OptimizeChoices): { room: Room; merged: number; removed: number; files: number } {
  let next = room;
  let merged = 0;
  if (choices.duplicates) {
    const rename = new Map<string, VariantId>();
    for (const [kept, ...others] of soundReport(room).duplicates) for (const other of others) { rename.set(other, kept!); merged++; }
    next = renamed(next, rename);
  }
  let removed = 0;
  let files = 0;
  if (choices.unused) {
    const report = soundReport(next);
    const library = { ...next.settings?.soundLibrary };
    for (const id of report.unused) { delete library[id]; removed++; }
    const soundFiles = { ...next.settings?.soundFiles } as Record<string, unknown>;
    // A file no kept sound plays goes with them.
    const playing = new Set(Object.values(library).flatMap(variant => variant?.sample ? [variant.sample] : []));
    for (const id of Object.keys(soundFiles)) if (!playing.has(id as never)) { delete soundFiles[id]; files++; }
    const settings: Record<string, unknown> = { ...next.settings, soundLibrary: library, soundFiles };
    if (!Object.keys(library).length) delete settings.soundLibrary;
    if (!Object.keys(soundFiles).length) delete settings.soundFiles;
    next = { ...next, settings: settings as Room['settings'] };
  }
  return { room: next, merged, removed, files };
}
