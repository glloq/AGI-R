import { materialSoundRefs } from './material-sounds';
import type { Entity, Room } from './room';
import { ACTION_SOUNDS, type ActionSound, type VariantId } from './sound-cues';
import { soundDependencies } from './sound-bank';
import { mergeSameSounds } from './sound-compile';
import { creditRequired, type SoundFileId } from './sound-files';

/**
 * What a wall, an open door and a floor let through when a source says nothing: the values the
 * game falls back on (`DEFAULT_SOUND_TRANSMISSION`, `audio/occlusion.ts`; `tests/sound-export.test.ts`
 * keeps the two equal). Written here because the export never reaches the game's audio code.
 */
export const USUAL_SOUND_TRANSMISSION = { wall: 0.2, openDoor: 1, floor: 0.2 } as const;

/** The label the schema asks for, where nobody reads it (as `game-export.ts` for the other names). */
const UNSEEN = '-';

type SoundFile = NonNullable<NonNullable<NonNullable<Room['settings']>['soundFiles']>[SoundFileId]>;

/** An imported file as the game needs it: no name, tags nor original; a credit only if owed. */
function playedFile(file: SoundFile): SoundFile {
  const { tags: _tags, original: _original, credit, ...kept } = file;
  void _tags; void _original;
  return { ...kept, label: UNSEEN, ...(credit && creditRequired(credit.license) ? { credit } : {}) };
}

/** What the export took out of the sounds of a level. */
export interface SoundsRemoved {
  /** Sounds of the bank that were the same sound as another, their uses moved to it (A6). */
  readonly merged: number;
  /** Imported files no kept sound plays (A4). */
  readonly files: number;
  /** Variants of the library that no sound the player can hear is assigned to. */
  readonly variants: number;
  /** Settings that changed nothing in play: fields of objects and assignments of the level. */
  readonly settings: number;
}

type SoundFields = Pick<Entity, 'soundCues' | 'soundGain' | 'soundReach' | 'soundTransmission' | 'soundPurpose' | 'soundDecor' | 'soundClue' | 'soundEvents'>;
const SOUND_FIELDS = ['soundCues', 'soundGain', 'soundReach', 'soundTransmission', 'soundPurpose', 'soundDecor', 'soundClue', 'soundEvents'] as const satisfies readonly (keyof SoundFields)[];

/**
 * The sound settings of one object as the game needs them, or `undefined` when nothing changes.
 *
 * - `soundPurpose` sorts the points of the Plan sonore (« ambiance »): the game never reads it.
 * - An object without a mechanism nor a background noise (`soundLoop`, SO-U6) never sounds (a cue
 *   comes from a mechanism's signal, a melody from a speaker): all its sound settings go.
 * - A volume of 1, a cue assigned to itself, a transmission equal to the usual one (or its floor
 *   share alone) say what the game does anyway.
 * - A source at volume 0 is never heard: its reach, its transmission and its sounds go. Its volume
 *   stays, and `soundDecor` too (a muted speaker still decides whether ZIA may speak through it).
 */
function playedSounds(entity: Entity): { fields: SoundFields; removed: number } | undefined {
  if (!SOUND_FIELDS.some(key => entity[key] !== undefined)) return undefined;
  const fields: { -readonly [K in keyof SoundFields]: SoundFields[K] } = {};
  const cues = Object.entries(entity.soundCues ?? {}).filter(([, sound]) => sound !== undefined);
  // What is set, a sound assigned counting for one; what stays is taken off as it is kept.
  let removed = cues.length + SOUND_FIELDS.filter(key => key !== 'soundCues' && entity[key] !== undefined).length;
  if (entity.mechanism || entity.soundLoop || entity.slime) {
    if (entity.soundDecor) { fields.soundDecor = true; removed--; }
    if (entity.soundGain === 0) { fields.soundGain = 0; removed--; }
    else {
      if (entity.soundGain !== undefined && entity.soundGain !== 1) { fields.soundGain = entity.soundGain; removed--; }
      if (entity.soundReach !== undefined) { fields.soundReach = entity.soundReach; removed--; }
      // A clue (audio v2, A2) keeps its priority and its note in the notebook.
      if (entity.soundClue) { fields.soundClue = true; removed--; }
      // The three phases of a machine (A5) are heard only from a mechanism's state.
      if (entity.mechanism && entity.soundEvents && Object.values(entity.soundEvents).some(Boolean)) { fields.soundEvents = entity.soundEvents; removed--; }
      const through = entity.soundTransmission;
      if (through) {
        const usualFloor = through.floor === undefined || through.floor === USUAL_SOUND_TRANSMISSION.floor;
        if (through.wall !== USUAL_SOUND_TRANSMISSION.wall || through.openDoor !== USUAL_SOUND_TRANSMISSION.openDoor || !usualFloor) {
          fields.soundTransmission = { wall: through.wall, openDoor: through.openDoor, ...(usualFloor ? {} : { floor: through.floor }) };
          // A usual floor share written beside other shares goes alone: one setting less.
          if (!usualFloor || through.floor === undefined) removed--;
        }
      }
      const kept = cues.filter(([cue, sound]) => sound !== cue);
      if (kept.length) { fields.soundCues = Object.fromEntries(kept) as NonNullable<Entity['soundCues']>; removed -= kept.length; }
    }
  }
  return removed ? { fields, removed } : undefined;
}

/**
 * The sounds of a level for « Exporter pour le jeu » (lot SO-U12): the same sounds, heard the same
 * way, without what only the atelier Sons reads and what changes nothing in play. Then the variants
 * of the library that nothing audible is assigned to, and the names of the others (the player never
 * sees a variant's name; the schema wants one, it becomes « - »).
 *
 * Pure, and it copies only what it changes: the atelier calls it to show what the game will keep.
 */
export function soundsForPlay(input: Room): { room: Room; removed: SoundsRemoved } {
  // The editor's row is visual only, including when comparing sounds for deduplication.
  const sourceLibrary = input.settings?.soundLibrary;
  const authorParts = Object.entries(sourceLibrary ?? {}).filter(([, variant]) => variant?.parts?.some(part => part.lane !== undefined));
  const compiledLibrary = authorParts.length ? { ...sourceLibrary } : undefined;
  if (compiledLibrary) for (const [id, variant] of authorParts) {
    if (variant?.parts) compiledLibrary[id as VariantId] = { ...variant, parts: variant.parts.map(({ lane, ...part }) => { void lane; return part; }) };
  }
  const inputForPlay = compiledLibrary ? { ...input, settings: { ...input.settings, soundLibrary: compiledLibrary } } : input;
  // The same sound under several names is one sound for the game (A6): made once, kept once.
  const { room, merged } = mergeSameSounds(inputForPlay);
  let settingsRemoved = 0;
  let entities: Entity[] | undefined;
  room.entities.forEach((entity, index) => {
    const played = playedSounds(entity);
    if (!played) return;
    const copy: Record<string, unknown> = { ...entity };
    for (const key of SOUND_FIELDS) delete copy[key];
    (entities ??= [...room.entities])[index] = { ...copy, ...played.fields } as Entity;
    settingsRemoved += played.removed;
  });
  const kept = entities ?? room.entities;

  const settings = room.settings;
  const actions = Object.entries(settings?.actionSounds ?? {}).filter(([event, sound]) => sound !== undefined && sound !== ACTION_SOUNDS[event as ActionSound]);
  const actionsRemoved = Object.keys(settings?.actionSounds ?? {}).length - actions.length;
  settingsRemoved += actionsRemoved;

  const library = settings?.soundLibrary;
  const assigned = new Set<string>([...actions.map(([, sound]) => sound), ...materialSoundRefs(room)]);
  for (const entity of kept) {
    for (const sound of Object.values(entity.soundCues ?? {})) assigned.add(sound);
    for (const sound of Object.values(entity.soundEvents ?? {})) if (sound) assigned.add(sound);
  }
  // What an assigned sound plays through its composites stays too (audio v2, A2).
  const needed = soundDependencies(library, assigned);
  const variants = Object.entries(library ?? {}).flatMap(([id, variant]) => variant && needed.has(id as VariantId) ? [[id, variant] as const] : []);
  const variantsRemoved = Object.keys(library ?? {}).length - variants.length;
  const named = variants.some(([, variant]) => variant.label !== UNSEEN);

  // Imported files (A4): those a kept variant plays, without what only the Lab reads (their name,
  // tags, the hash of the original); a credit stays where the licence asks for one.
  const used = new Set(variants.flatMap(([, variant]) => variant.sample ? [variant.sample] : []));
  const files = Object.entries(settings?.soundFiles ?? {}).flatMap(([id, file]) => file && used.has(id as SoundFileId) ? [[id, playedFile(file)] as const] : []);
  const filesRemoved = Object.keys(settings?.soundFiles ?? {}).length - files.length;
  const filesTrimmed = files.some(([id, file]) => JSON.stringify(file) !== JSON.stringify(settings?.soundFiles?.[id as SoundFileId]));

  const removed = { merged, variants: variantsRemoved, settings: settingsRemoved, files: filesRemoved };
  if (!entities && !actionsRemoved && !variantsRemoved && !named && !filesRemoved && !filesTrimmed) return { room: merged ? room : inputForPlay, removed };
  const next = { ...settings } as { -readonly [K in keyof NonNullable<Room['settings']>]: NonNullable<Room['settings']>[K] };
  if (actions.length) next.actionSounds = Object.fromEntries(actions) as NonNullable<typeof next.actionSounds>;
  else delete next.actionSounds;
  if (variants.length) next.soundLibrary = Object.fromEntries(variants.map(([id, variant]) => [id, { ...variant, label: UNSEEN }])) as NonNullable<typeof next.soundLibrary>;
  else delete next.soundLibrary;
  if (files.length) next.soundFiles = Object.fromEntries(files) as NonNullable<typeof next.soundFiles>;
  else delete next.soundFiles;
  const out: { -readonly [K in keyof Room]: Room[K] } = { ...room, entities: kept };
  if (Object.keys(next).length) out.settings = next;
  else delete out.settings;
  return { room: out, removed };
}
