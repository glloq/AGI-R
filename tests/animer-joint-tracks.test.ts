import { expect, test } from 'vitest';
import { keyModelParts, newClip, trackTitle } from '../src/content/animation/edit';

// ANIMER-3 (docs/127): the joints of a model are told apart and sit under its name in the timeline.
test('a joint track says its part and is grouped under the model', () => {
  const clip = newClip(undefined, 'Geste');
  const posed = keyModelParts(clip, 'bras', new Map([['epaule', 1], ['coude', 0.5]]), 1, 'Bras robotisé articulé')!;
  expect(posed.tracks.map(trackTitle)).toEqual(['Articulation « epaule »', 'Articulation « coude »']);
  expect(posed.tracks.map(track => track.group)).toEqual(['Bras robotisé articulé', 'Bras robotisé articulé']);
  // Without a name, no group (as before).
  expect(keyModelParts(clip, 'bras', new Map([['epaule', 1]]), 1)!.tracks[0]!.group).toBeUndefined();
});
