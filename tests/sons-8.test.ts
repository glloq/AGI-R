import { expect, it } from 'vitest';
import { addSounds, dropUnusedReady, engineAsVariant, levelSounds, readySounds, SOUND_GROUPS, type AvailableSound } from '../src/apps/sound-editor/catalogue/available';
import { COMPOSITIONS } from '../src/apps/sound-editor/catalogue/compositions';
import { buildRecipes } from '../src/apps/sound-editor/catalogue/recipes';
import { slotSound, slotValue, withSlot, type SoundSlot } from '../src/apps/sound-editor/sound-slots';
import { CUES, type Cue } from '../src/audio/cues';
import { noirRoom } from '../src/content/maps/noir';
import { readCurrentRoom, type Room } from '../src/content/room';
import type { VariantId } from '../src/content/sound-cues';
import { soundsForPlay } from '../src/content/sound-export';

const noir = noirRoom();
const labels = Object.fromEntries(CUES.map(cue => [cue, cue])) as Record<Cue, string>;
const ready = (key: string): AvailableSound => {
  const sound = readySounds().find(item => item.key === key);
  if (!sound) throw new Error(key);
  return sound;
};
const place = (room: Room, slot: SoundSlot, sound: AvailableSound) => {
  const added = addSounds(room, sound.key as VariantId, sound.variants);
  return withSlot(added.room, slot, added.key);
};
const knock: SoundSlot = { at: 'family', family: 'metal', use: 'impact' };

it('SONS-8 : tous les sons préparés sont disponibles, chacun une fois, simples et composés', () => {
  const all = readySounds();
  const keys = all.map(sound => sound.key);
  expect(new Set(keys).size).toBe(keys.length);
  for (const recipe of buildRecipes()) expect(keys).toContain(`son-ucs-${recipe.id}`);
  for (const composition of COMPOSITIONS) expect(ready(`son-pret-${composition.id}`).parts).toBeGreaterThan(1);
  for (const sound of all) {
    expect(SOUND_GROUPS).toContain(sound.group);
    expect(sound.seconds, sound.key).toBeGreaterThan(0);
  }
});

it('SONS-8 : chaque son prêt passe le schéma du niveau et reste dans le jeu exporté une fois choisi', () => {
  for (const sound of readySounds()) {
    const room = place(noir, { at: 'action', key: 'jump' }, sound);
    const read = readCurrentRoom(JSON.parse(JSON.stringify(room)));
    const played = soundsForPlay(read).room.settings!.soundLibrary!;
    expect(Object.keys(played), sound.key).toEqual(expect.arrayContaining(Object.keys(sound.variants)));
  }
});

it('SONS-8 : écouter ou lister n’ajoute rien, choisir deux fois le même son ne le copie pas', () => {
  const sound = ready('son-pret-choc-boulons');
  const once = place(noir, knock, sound);
  const twice = place(once, { at: 'action', key: 'landing' }, sound);
  expect(Object.keys(twice.settings!.soundLibrary!)).toEqual(Object.keys(once.settings!.soundLibrary!));
  expect(slotSound(twice, knock)).toBe(sound.key);
});

it('SONS-8 : un son du niveau modifié sous le même nom n’est jamais écrasé', () => {
  const sound = readySounds().find(item => item.key.startsWith('son-ucs-') && !item.parts)!;
  const key = sound.key as VariantId;
  const first = place(noir, knock, sound);
  const own = { ...first.settings!.soundLibrary![key]!, zzfx: [0.3, 0, 500] };
  const edited: Room = { ...first, settings: { ...first.settings!, soundLibrary: { ...first.settings!.soundLibrary, [key]: own } } };
  const added = addSounds(edited, key, sound.variants);
  expect(added.key).not.toBe(key);
  expect(added.room.settings!.soundLibrary![key]).toEqual(own);
});

it('SONS-8 : un son prêt remplacé quitte le niveau avec ses parties, un son modifié ou encore utilisé reste', () => {
  const bolts = ready('son-pret-choc-boulons');
  const before = Object.keys(noir.settings?.soundLibrary ?? {});
  const used = place(noir, knock, bolts);
  const freed = withSlot(used, knock, undefined);
  expect(Object.keys(dropUnusedReady(freed, bolts.key as VariantId).settings?.soundLibrary ?? {})).toEqual(before);
  expect(dropUnusedReady(used, bolts.key as VariantId).settings?.soundLibrary).toEqual(used.settings?.soundLibrary);
});

it('SONS-8 : un son du moteur peut servir de choc, et l’origine se retrouve', () => {
  const { id, own } = engineAsVariant(noir, 'chime', 'Carillon');
  const added = addSounds(noir, id, { [id]: own });
  const room = withSlot(added.room, knock, added.key);
  expect(slotValue(readCurrentRoom(JSON.parse(JSON.stringify(room))), knock)).toBe(added.key);
  expect(slotValue(withSlot(room, knock, undefined), knock)).toBeUndefined();
  expect(levelSounds(room, labels).some(sound => sound.key === added.key)).toBe(true);
});
