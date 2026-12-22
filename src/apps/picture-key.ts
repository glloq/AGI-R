import type { Entity } from '../content/room';

/**
 * What the edit view draws of an object, as a key: the same key, the same picture. Its sounds
 * (the sound of each event, volume, reach, what walls let through, ambience) are no part of it:
 * the atelier « Sons » changes them without the view building anything again. Nothing under
 * `src/rendering` may read these fields (`tests/picture-key.test.ts` checks it).
 */
export const pictureKey = (entity: Entity) => JSON.stringify({
  ...entity, soundCues: undefined, soundGain: undefined, soundReach: undefined, soundTransmission: undefined, soundPurpose: undefined, soundDecor: undefined,
  ...(entity.mechanism?.type === 'speaker' ? { mechanism: { ...entity.mechanism, music: undefined } } : {}),
});
