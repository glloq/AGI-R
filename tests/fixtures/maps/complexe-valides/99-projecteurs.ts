// Complexe, lot PROJ-1 (greg 2026-12-21, docs/135): two projectors to compare. In the hall a video
// projector on the floor fills the canvas unrolled on the west wall, always lit; its beam leaves low
// enough for R-01 to throw its shadow on the canvas when it stops in front of it (PROJ-2). In the dark room a
// film projector stands on the duct and throws its countdown over the barrels; it waits for the switch
// beside the door (the link shows in Orchestrer, like any other).
import { createPiece } from '../../../../src/content/pieces';
import { rotateEntity } from '../../../../src/content/room-edit';
import type { Entity } from '../../../../src/content/room';
import { WALL, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const PROJECTION = { hall: 'projecteur-hall', canvas: 'projecteur-toile', film: 'projecteur-bobines', button: 'projecteur-bouton' } as const;

/** A piece turned by quarters, its centre at `position`; without `x`, its back on a west wall. */
function set(choice: string, turns: number, position: readonly [number | { wall: number }, number, number], extra: Partial<Entity> & Pick<Entity, 'id' | 'label'>): Entity {
  const turned = rotateEntity(createPiece({ entities: [] }, choice), turns);
  const [x, y, z] = position;
  return { ...turned, ...extra, position: [typeof x === 'number' ? x : x.wall + WALL / 2 + turned.size[0] / 2 + 0.001, y, z] } as Entity;
}

export default {
  entities: ({ add }) => {
    add(set('kit:projection-screen', 1, [{ wall: 0 }, 1.2, 4.15], { id: PROJECTION.canvas, label: 'Toile du hall (PROJ-1)' }));
    // Beside the conveyor, clear of the ways to the doors, turned to the canvas over the capsule.
    add(set('projector:desk-projector', 3, [4.65, 0.06, 2.95], {
      id: PROJECTION.hall, label: 'Vidéoprojecteur du hall (PROJ-1)',
      screen: { show: 'clip', clip: 'robot' }, projection: { width: 1.8, pitch: -14 }, angle: 14,
    }));
    add(set('projector:film-projector', 2, [11.1, 0.616, 6.3], {
      id: PROJECTION.film, label: 'Projecteur à bobines (PROJ-1)',
      screen: { show: 'clip', clip: 'countdown' }, projection: { width: 1.7, pitch: -27, format: '4:3' }, mechanism: { type: 'lamp' },
    } as Partial<Entity> & Pick<Entity, 'id' | 'label'>));
    add(set('kit:wall-switch', 1, [{ wall: 9 }, 0.35, 4.62], { id: PROJECTION.button, label: 'Interrupteur du projecteur (PROJ-1)' }));
  },
  links: [{ from: PROJECTION.button, to: PROJECTION.film, input: 'in' }],
} satisfies ComplexePart;
