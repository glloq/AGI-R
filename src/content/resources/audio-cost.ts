import type { Room } from '../room';

export const MAX_AUDIO_SETTINGS_KIB = 16;

export function audioCost(room: Pick<Room, 'entities' | 'settings'>) {
  const recipes = room.settings?.audio;
  const variants = room.settings?.soundLibrary;
  const actions = room.settings?.actionSounds;
  // Every object with a sound setting, a continuous sound (SO-U6) or a clue (A2) included (A1).
  const sources = room.entities.filter(entity => entity.soundCues || entity.soundGain !== undefined || entity.soundPurpose || entity.soundReach !== undefined || entity.soundTransmission || entity.soundDecor || entity.soundLoop || entity.soundClue || entity.soundEvents);
  const bytes = recipes || variants || actions || sources.length ? new TextEncoder().encode(JSON.stringify({
    recipes, variants, actions,
    sources: sources.map(e => ({ id: e.id, cues: e.soundCues, gain: e.soundGain, reach: e.soundReach, transmission: e.soundTransmission, purpose: e.soundPurpose, decor: e.soundDecor, loop: e.soundLoop, clue: e.soundClue, events: e.soundEvents })),
  })).length : 0;
  /** Objects with a continuous sound: each holds a voice as long as it is heard. */
  const loops = room.entities.reduce((count, entity) => count + (((entity.soundLoop && entity.soundLoop.gain !== 0) || (entity.mechanism && entity.soundEvents?.run)) && entity.soundGain !== 0 ? 1 : 0), 0);
  return { recipes: Object.keys(recipes ?? {}).length + Object.keys(variants ?? {}).length, kib: bytes / 1024, loops };
}
