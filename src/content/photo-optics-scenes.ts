import { createClosedRoom } from './room-builder';
import { insertPrefab } from './prefabs';
import type { Entity } from './room';

/**
 * Lab scenes of the photographic optics (lots O1–O7, docs/27): each one a tested setup, gathered
 * as stations of the presentation room « Photo : supports et projections ».
 */

/** Dim room: projected light reads better when the ambient light stays low. */
const dim = { ambient: 0.5, ambientColor: '#e8f8ff', sun: true, key: { intensity: 0.8, color: '#fff1db', azimuth: -38.7, elevation: 51.3 } };

const floppy = (id: string, label: string, position: Entity['position'], disk: Record<string, unknown>) => ({
  id, label, position, size: [0.12, 0.02, 0.12], color: '#d83a3a', solid: false,
  mechanism: { type: 'item', disk: { kind: 'photo', ...disk } },
}) as Entity;

/**
 * O1 — Photo floppies: an archive floppy recorded by the author (photo of the cyan plate,
 * write-protected) opens the reader once carried and projected; a blank floppy records one photo
 * of the robot, replaced by the next, with one undo.
 */
export const photoFloppyRoom = () => {
  const room = insertPrefab(
    { ...createClosedRoom('photo-floppy-lab', 'Disquettes photo', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8], lighting: dim },
    'photo-lock', [0, 0, 0],
  );
  return { ...room, entities: [...room.entities,
    floppy('archive', 'Disquette ARCHIVE (protégée)', [0.45, 0.01, 1.35], { label: 'ARCHIVE', photo: { image: 'img-share-4-a', code: 'cyan-panel' }, writeProtected: true }),
    floppy('blank', 'Disquette photo vierge', [-0.45, 0.01, 1.35], { label: 'VIERGE' }),
  ] };
};

/**
 * O1 — Photo of a projection: photograph image A, project it on screen B (the digit appears),
 * photograph the result, then project that photo on screen C: it still holds image A, so C
 * holds it as well. Fixed exposure keeps successive photos from drifting.
 */
export const photoRecursiveRoom = () => {
  const room = insertPrefab(
    { ...createClosedRoom('photo-recursive-lab', 'Photo d’une projection', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8], lighting: dim },
    'cipher', [0, 0, 0],
  );
  const size: Entity['size'] = [0.01, 0.5144, 0.4];
  return { ...room, entities: [...room.entities,
    { id: 'stand-c', label: 'Support de l’écran C', position: [-1.85, 0.42, 0.8], size: [0.08, 0.84, 0.6], color: '#3d4a52', solid: true },
    { id: 'image-c', label: 'Écran C (photo de la projection)', position: [-1.805, 0.45, 0.8], size, color: '#ffffff', solid: false,
      mechanism: { type: 'decal', facing: '+x', content: 'texture', texture: 'img-share-4-b', frame: 'none', clue: true, reveal: 'always', match: { image: 'img-share-4-a', snap: true } } },
  ] as Entity[] };
};
