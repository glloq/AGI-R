// Complexe, the platform on jacks (lot VERINS-1, docs/195; greg 2026-12-25): six jacks lean a deck
// under R-01, against the hall's north wall, facing the capsule's way out. Three buttons beside it choose what it
// does, one notch at a time: the motion, the angle (5° a notch) and the speed. Low and flat at rest,
// it starts once R-01 is on it.
import { board } from '../../../demos/demo-kit';
import { createPiece } from '../../../pieces';
import { createFormPiece, withFormChange } from '../../../forms';
import { JACK_ANGLE_STEP, JACK_MOTION_LABELS, JACK_MOTIONS, JACK_PACES } from '../../../jacks';
import type { Entity } from '../../../room';
import { WALL, type ComplexePart } from '../commun';

export const JACK_TEST = { deck: 'verins-plateforme', motion: 'verins-mouvement', angle: 'verins-angle', pace: 'verins-vitesse', board: 'verins-panneau' } as const;
export const JACK_SPOT = [6.2, 1.05] as const;

/** A notched button on the north wall. */
function dial(id: string, label: string, x: number, labels: readonly string[]): Entity {
  const made = createPiece({ entities: [] }, 'step-button', x, 0);
  return { ...made, id, label, position: [x, 0.4, WALL / 2 + made.size[2] / 2 + 0.001], mechanism: { type: 'step-button', count: labels.length, labels: [...labels] } };
}

export default {
  entities: ({ add }) => {
    let deck = createFormPiece({ entities: [] }, 'platform', ...JACK_SPOT);
    for (const [key, value] of Object.entries({ w: 1.4, d: 1.4, h: 0.6, style: 4, edge: 2, mount: 1 })) deck = withFormChange(deck, { param: [key, value] });
    // Its front, free of jacks, to the hall.
    add({ ...deck, id: JACK_TEST.deck, label: 'Plateforme à vérins', yaw: 2,
      jacks: { count: 6, motion: 'all', angle: 15, period: 5, mode: 'auto', dials: { motion: JACK_TEST.motion, angle: JACK_TEST.angle, pace: JACK_TEST.pace } } });
    add(dial(JACK_TEST.motion, 'Vérins : mouvement', 7.35, JACK_MOTIONS.map(motion => JACK_MOTION_LABELS[motion])));
    add(dial(JACK_TEST.angle, 'Vérins : angle', 7.75, Array.from({ length: 7 }, (_, at) => `${(at + 1) * JACK_ANGLE_STEP}°`)));
    add(dial(JACK_TEST.pace, 'Vérins : vitesse', 8.15, JACK_PACES.map(pace => `${String(pace).replace('.', ',')} s`)));
    add(board(JACK_TEST.board, 'Plateforme à vérins', ['Boutons : mouvement, angle, vitesse.', 'Puis montez dessus.'], [7.75, 1.05, WALL / 2 + 0.006], '+z', 1.1));
  },
} satisfies ComplexePart;
