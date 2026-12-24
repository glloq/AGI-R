import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomSchema } from '../src/content/room-migrations';
import { animationAdvice } from '../src/content/animation/advice';
import { trackTitle } from '../src/content/animation/edit';
import { WAVING_ARM, WAVING_CLIP } from '../src/content/maps/complexe/parties/93-bras-anime';

// ANIMER-3 (docs/127): the red room's arm waves; its joints are named tracks grouped under it.
test('Complexe : le bras de la salle rouge salue, une piste par articulation, groupées', () => {
  const room = roomSchema.parse(complexeRoom());
  const arm = room.entities.find(entity => entity.id === WAVING_ARM)!;
  expect(arm.importedModel).toBeDefined();
  const clip = room.animations!.clips.find(item => item.id === WAVING_CLIP)!;
  expect(clip.autoplay).toBe(true);
  const joints = clip.tracks.filter(track => 'property' in track && track.property === 'model.part');
  expect(joints.map(trackTitle)).toEqual(['base', 'epaule', 'coude', 'pince-gauche', 'pince-droite'].map(part => `Articulation « ${part} »`));
  expect(new Set(joints.map(track => track.group))).toEqual(new Set(['Bras de la salle rouge']));
  expect(animationAdvice(room).filter(item => item.clip === WAVING_CLIP)).toEqual([]);
});
