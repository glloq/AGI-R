import { ACTION_SOUNDS, isVariant, resolveCue, type ActionSound, type Cue, type CueAssignment, type SoundKey, type VariantId } from '../../audio/cues';
import { entityFamily, objectImpact, type FamilySounds, type SoundFamily } from '../../content/material-sounds';
import type { Entity, Room } from '../../content/room';

/**
 * A place of the level that plays one sound, and that the author fills from the whole library
 * (lot SONS-8, docs/148): a gesture or a shock of R-01, the choc or the rolling of a material, the
 * choc of one object, an event of a source. Read and written here, the same way for all four.
 */
export type SoundSlot =
  | { readonly at: 'action'; readonly key: ActionSound }
  | { readonly at: 'family'; readonly family: SoundFamily; readonly use: keyof FamilySounds }
  | { readonly at: 'object'; readonly id: string }
  | { readonly at: 'cue'; readonly id: string; readonly cue: Cue };

export const slotId = (slot: SoundSlot) => slot.at === 'action' ? `action:${slot.key}`
  : slot.at === 'family' ? `family:${slot.family}:${slot.use}`
    : slot.at === 'object' ? `object:${slot.id}` : `cue:${slot.id}:${slot.cue}`;

/** What the level writes there: undefined, the sound of origin. */
export function slotValue(room: Room, slot: SoundSlot): CueAssignment | undefined {
  switch (slot.at) {
    case 'action': return room.settings?.actionSounds?.[slot.key];
    case 'family': return room.settings?.materialSounds?.[slot.family]?.[slot.use];
    case 'object': return objectImpact(room.entities.find(entity => entity.id === slot.id));
    case 'cue': return room.entities.find(entity => entity.id === slot.id)?.soundCues?.[slot.cue];
  }
}

/** The engine's sound of the place, when it is one of its cues (a material has its own noise). */
export const slotOrigin = (slot: SoundSlot): Cue | undefined => slot.at === 'action' ? ACTION_SOUNDS[slot.key] : slot.at === 'cue' ? slot.cue : undefined;
/** What the place plays now: « silent » excepted, undefined where the engine makes the noise of the material. */
export function slotSound(room: Room, slot: SoundSlot): SoundKey | undefined {
  const value = slotValue(room, slot);
  const origin = slotOrigin(slot);
  if (origin) return resolveCue(origin, value);
  return value === 'silent' ? undefined : value;
}
/** The materials and the objects name sounds of the level only: an engine sound is copied into it. */
export const slotTakesCues = (slot: SoundSlot) => slot.at === 'action' || slot.at === 'cue';
export const slotTakesSilence = (slot: SoundSlot) => slot.at !== 'family' || slot.use === 'push';
/** A rolling noise and the rub of a pushed object turn in a loop: only the sounds made of samples can. */
export const slotLoops = (slot: SoundSlot) => slot.at === 'family' && slot.use !== 'impact';

/** The level with one object's own choc set (undefined: its family's again; « silent »: none). */
export function withObjectImpact(room: Room, id: string, sound: VariantId | 'silent' | undefined): Room {
  return withEntityCue(room, id, 'thud', sound);
}

function withEntityCue(room: Room, id: string, cue: Cue, sound: CueAssignment | undefined): Room {
  return {
    ...room,
    entities: room.entities.map(entity => {
      if (entity.id !== id) return entity;
      const cues = { ...entity.soundCues };
      if (sound) cues[cue] = sound;
      else delete cues[cue];
      const { soundCues: _old, ...rest } = entity;
      void _old;
      return (Object.keys(cues).length ? { ...rest, soundCues: cues } : rest) as Entity;
    }),
  };
}

/** The level with `family`'s sound for `use` set (undefined: back to the engine's). */
export function withFamilySound<U extends keyof FamilySounds>(room: Room, family: SoundFamily, use: U, sound: FamilySounds[U]): Room {
  const all = { ...room.settings?.materialSounds };
  const line: { -readonly [K in keyof FamilySounds]: FamilySounds[K] } = { ...all[family] };
  if (sound) line[use] = sound;
  else delete line[use];
  if (Object.keys(line).length) all[family] = line;
  else delete all[family];
  const settings = { ...room.settings, materialSounds: Object.keys(all).length ? all : undefined };
  if (!settings.materialSounds) delete settings.materialSounds;
  return { ...room, settings };
}

/** The level with this sound at the place; the sound of origin is written as nothing. */
export function withSlot(room: Room, slot: SoundSlot, wanted: CueAssignment | undefined): Room {
  const value = wanted === slotOrigin(slot) ? undefined : wanted;
  switch (slot.at) {
    case 'action': {
      const actionSounds = { ...room.settings?.actionSounds };
      if (value) actionSounds[slot.key] = value;
      else delete actionSounds[slot.key];
      return { ...room, settings: { ...room.settings, actionSounds: Object.keys(actionSounds).length ? actionSounds : undefined } };
    }
    case 'family': return withFamilySound(room, slot.family, slot.use, value === 'silent' ? (slot.use === 'push' ? value : undefined) as undefined : value && isVariant(value) ? value : undefined);
    case 'object': return withObjectImpact(room, slot.id, value === 'silent' || (value && isVariant(value)) ? value : undefined);
    case 'cue': return withEntityCue(room, slot.id, slot.cue, value);
  }
}

/** The material of the object of the place, or of the place itself. */
export function slotFamily(room: Room, slot: SoundSlot): SoundFamily | undefined {
  return slot.at === 'family' ? slot.family : slot.at === 'object' ? entityFamily(room.entities.find(entity => entity.id === slot.id)) : undefined;
}
