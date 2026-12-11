import type { Room } from '../room';

export const MAX_AUDIO_SETTINGS_KIB = 8;

export function audioCost(room: Pick<Room, 'entities' | 'settings'>) {
  const recipes = room.settings?.audio;
  const variants = room.settings?.soundLibrary;
  const actions = room.settings?.actionSounds;
  const sources = room.entities.filter(entity => entity.soundCues || entity.soundGain !== undefined || entity.soundPurpose || entity.soundReach !== undefined || entity.soundTransmission || entity.soundDecor);
  const bytes = recipes || variants || actions || sources.length ? new TextEncoder().encode(JSON.stringify({
    recipes, variants, actions,
    sources: sources.map(e => ({ id: e.id, cues: e.soundCues, gain: e.soundGain, reach: e.soundReach, transmission: e.soundTransmission, purpose: e.soundPurpose, decor: e.soundDecor })),
  })).length : 0;
  return { recipes: Object.keys(recipes ?? {}).length + Object.keys(variants ?? {}).length, kib: bytes / 1024 };
}
