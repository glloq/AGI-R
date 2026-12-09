import { createClosedRoom } from '../../../src/content/room-builder';
import { positionsOfDetents } from '../../../src/content/positions';
import { insertPrefab } from '../../../src/content/prefabs';
import type { Entity } from '../../../src/content/room';

/**
 * Lab scenes of the photographic optics (lots O1–O7, docs/27): each one a tested setup, gathered
 * as stations of the presentation room « Photo : supports et projections ».
 */

/** Dim room: projected light reads better when the ambient light stays low. */
const dim = { ambient: 0.5, ambientColor: '#e8f8ff', sun: false, fill: { intensity: 0.36, color: '#fff1db', azimuth: 15, elevation: 35 } };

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

const part = (id: string, label: string, position: Entity['position'], size: Entity['size'], color: string, solid: boolean, mechanism?: Entity['mechanism']) =>
  ({ id, label, position, size, color, solid, ...(mechanism ? { mechanism } : {}) }) as Entity;

/** Eye height of R-01 at rest: mirrors and targets of the photo scenes stand on its axis. */
const EYE = 0.34;

/**
 * O2 — Photo through a mirror: the reader stands behind a partition, out of the robot's sight.
 * Photograph the cyan plate (east), then set the mirror (north) with its lever: the projected
 * photo, reflected, lands on the reader and opens the door. Its outline is the mirror's.
 */
export const photoMirrorRoom = () => {
  const room = { ...createClosedRoom('photo-mirror-lab', 'Photo et miroir', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] as Entity['position'], lighting: dim };
  // Mirror (0, -1) sends the light from the robot (heading north) towards the reader.
  const out = Math.atan2(-1.25, -0.6 - -1.0);
  const angle = Number(Math.atan2(Math.sin(out), Math.cos(out) + 1).toFixed(4));
  return { ...room, entities: [...room.entities,
    part('clue', 'Plaque cyan à photographier', [1.3, EYE, 0.8], [0.08, 0.5, 0.45], '#49ceca', true, { type: 'photo-clue', code: 'cyan-mirror' }),
    // The partition hides the reader from the robot, well clear of the reflected path.
    part('partition', 'Cloison', [-0.7, 0.5, 0.35], [0.1, 1, 0.9], '#536a76', true),
    part('reader', 'Lecteur photo derrière la cloison', [-1.25, EYE, -0.6], [0.11, 0.6, 0.9], '#e7a25d', true, { type: 'photo-reader', code: 'cyan-mirror' }),
    part('mirror', 'Miroir orientable', [0, EYE, -1.0], [0.45, 0.45, 0.03], '#9fd6e8', false, { type: 'mirror', axis: 'y', positions: positionsOfDetents([-1.0, angle, 0.3]) }),
    part('stand', 'Pied du miroir', [0, 0.04, -1.05], [0.3, 0.08, 0.2], '#3d4a52', true),
    // The middle detent sends the photo onto the reader; the lever starts on the first one.
    part('lever', 'Levier du miroir', [0.5, 0.3, 0.2], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [-1.0, angle, 0.3] }),
    part('door', 'Porte du lecteur', [1.2, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
  ], links: [{ from: 'lever', to: 'mirror' }, { from: 'reader', to: 'door' }] };
};

/**
 * O2 — Two mirrors in a row: the robot projects north; mirror A turns the light east, mirror B
 * (on its lever) turns it south onto a light sensor that sees the projector. The picture arrives
 * the right way round again (two reflections).
 */
export const photoDoubleMirrorRoom = () => {
  const room = { ...createClosedRoom('photo-double-mirror-lab', 'Deux miroirs', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.6] as Entity['position'], lighting: dim };
  // Large mirrors and short legs: a few degrees of aim still reach the sensor (docs/27 § 20).
  return { ...room, entities: [...room.entities,
    // Mirror A is fixed at 45°: without a control, a part rests at its first position.
    part('mirror-a', 'Miroir A (fixe)', [0, EYE, -1.0], [0.65, 0.5, 0.03], '#9fd6e8', false, { type: 'mirror', axis: 'y', positions: { start: 0.7854 * 180 / Math.PI, step: 0 } }),
    part('mirror-b', 'Miroir B (levier)', [1.0, EYE, -1.0], [0.8, 0.5, 0.03], '#9fd6e8', false, { type: 'mirror', axis: 'y', positions: positionsOfDetents([-1.4, -0.7854, 0]) }),
    part('mount-a', 'Monture du miroir A (45°)', [-0.45, 0.05, -1.0], [0.1, 0.1, 0.1], '#3d4a52', false, { type: 'gear', axis: 'y', ratio: 1, offset: 0 }),
    part('lever', 'Levier du miroir B', [0.5, 0.3, 0.0], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [-1.4, -0.7854, 0] }),
    part('sensor', 'Capteur du projecteur', [1.0, EYE, 0.4], [0.3, 0.2, 0.06], '#f2b632', false, { type: 'light-sensor', robotLamp: false, projector: true }),
    part('indicator', 'Voyant du capteur', [1.0, 0.62, 0.4], [0.12, 0.12, 0.12], '#a6f0c4', false, { type: 'lamp' }),
    part('door', 'Porte du capteur', [-1.2, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
  ], links: [{ from: 'lever', to: 'mirror-b' }, { from: 'sensor', to: 'indicator' }, { from: 'sensor', to: 'door' }] };
};

/**
 * O7 — Combination: the photo goes north to a mirror (turned with its lever), east through a red
 * filter, and reaches a sensor that only accepts red projector light. Mirror and filter together
 * open the door (lots O1, O2 and O4 in one setup).
 */
export const opticalCombinationRoom = () => {
  const room = { ...createClosedRoom('optical-combination-lab', 'Combinaison optique', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] as Entity['position'], lighting: dim };
  return { ...room, entities: [...room.entities,
    part('mirror', 'Miroir orientable', [0, EYE, -1.0], [0.5, 0.45, 0.03], '#9fd6e8', false, { type: 'mirror', axis: 'y', positions: positionsOfDetents([0, 0.7854]) }),
    part('lever', 'Levier du miroir', [0.5, 0.3, 0.2], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [0, 0.7854] }),
    part('filter', 'Filtre rouge', [0.7, EYE, -1.0], [0.02, 0.45, 0.45], '#e05050', false, { type: 'optical-filter', spectrum: 'red', controlled: false }),
    part('filter-stand', 'Pied du filtre', [0.7, 0.04, -1.0], [0.06, 0.08, 0.06], '#2c343a', true),
    part('sensor', 'Capteur rouge du projecteur', [1.6, EYE, -1.0], [0.06, 0.2, 0.3], '#f2b632', false, { type: 'light-sensor', robotLamp: false, projector: true, spectrum: 'red' }),
    part('door', 'Porte', [-1.2, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
  ], links: [{ from: 'lever', to: 'mirror' }, { from: 'sensor', to: 'door' }] };
};

/**
 * V6 — Fixed projector with a floppy slot (docs/engine/20): the robot carries the archive floppy
 * to the projector and inserts it; the projector, aimed by the author, projects its photo on the
 * reader and the door opens. The blank floppy projects nothing. The pilot lamp follows the
 * projector's output. The robot's own projector plays no part.
 */
export const photoProjectorRoom = () => {
  const room = { ...createClosedRoom('photo-projector-lab', 'Projecteur à disquette', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 1.2] as Entity['position'], lighting: dim };
  return { ...room, entities: [...room.entities,
    part('stand', 'Pied du projecteur', [0, 0.11, -0.2], [0.22, 0.22, 0.22], '#3d4a52', true),
    // Lens at eye height, aimed north at the reader: 1.5 of throw gives a picture as wide as it.
    part('slide', 'Projecteur à disquette', [0, EYE, -0.2], [0.3, 0.24, 0.34], '#c9a23f', true, { type: 'photo-projector', radians: 0, throwRatio: 1.5, controlled: false }),
    part('reader', 'Lecteur photo', [0, EYE, -1.6], [0.9, 0.6, 0.11], '#e7a25d', true, { type: 'photo-reader', code: 'archive-slide' }),
    part('pilot', 'Voyant « projette »', [-0.9, 0.9, -1.9], [0.225, 0.13, 0.18], '#75d9af', false, { type: 'lamp' }),
    part('door', 'Porte du lecteur', [1.2, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] }),
    floppy('archive', 'Disquette ARCHIVE (protégée)', [0.6, 0.01, 0.9], { label: 'ARCHIVE', photo: { image: 'img-share-4-a', code: 'archive-slide' }, writeProtected: true }),
    floppy('blank', 'Disquette photo vierge', [-0.6, 0.01, 0.9], { label: 'VIERGE' }),
  ], links: [{ from: 'slide', to: 'pilot' }, { from: 'reader', to: 'door' }] };
};
