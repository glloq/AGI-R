// Complexe, the platform on jacks (lot VERINS-1, docs/195; greg 2026-12-25): six jacks lean a deck
// under R-01, against the hall's north wall; its front turned to its three rotary selectors (greg 2027-01-01),
// their positions written around them: the motion, the angle (5° a position) and the speed. Low and flat at rest,
// it starts once R-01 is on it.
import { board } from '../../../demos/demo-kit';
import { createPiece } from '../../../pieces';
import { createFormPiece, withFormChange } from '../../../forms';
import { JACK_ANGLE_STEP, JACK_MOTIONS, JACK_PACES, type JackMotion } from '../../../jacks';
import type { Entity } from '../../../room';
import { WALL, type ComplexePart } from '../commun';

export const JACK_TEST = { deck: 'verins-plateforme', motion: 'verins-mouvement', angle: 'verins-angle', pace: 'verins-vitesse', board: 'verins-panneau' } as const;
export const JACK_SPOT = [6.2, 1.05] as const;

/** The motions in one short word, read from the floor. */
const NAMES: Readonly<Record<JackMotion, string>> = { still: 'Fixe', roll: 'Roulis', pitch: 'Tangage', swirl: 'Tourne', waves: 'Houle', jolts: 'Secousses', all: 'Tout' };

/** A rotary selector on the north wall, as wide as its names ask. */
function dial(id: string, title: string, x: number, width: number, labels: readonly string[]): Entity {
  const made = createPiece({ entities: [] }, 'selector', x, 0);
  return { ...made, id, label: `Vérins : ${title.toLowerCase()}`, size: [width, 0.34, 0.08], position: [x, 0.4, WALL / 2 + 0.041], mechanism: { type: 'selector', axis: 'z', labels: [...labels], face: { title } } };
}

export default {
  entities: ({ add }) => {
    let deck = createFormPiece({ entities: [] }, 'platform', ...JACK_SPOT);
    for (const [key, value] of Object.entries({ w: 1.4, d: 1.4, h: 0.6, style: 4, edge: 2, mount: 1 })) deck = withFormChange(deck, { param: [key, value] });
    // Its front, free of jacks, to the buttons.
    add({ ...deck, id: JACK_TEST.deck, label: 'Plateforme à vérins', yaw: 3,
      jacks: { count: 6, motion: 'all', angle: 15, period: 5, mode: 'auto', dials: { motion: JACK_TEST.motion, angle: JACK_TEST.angle, pace: JACK_TEST.pace } } });
    add(dial(JACK_TEST.motion, 'Mouvement', 7.35, 0.56, JACK_MOTIONS.map(motion => NAMES[motion])));
    add(dial(JACK_TEST.angle, 'Angle', 7.87, 0.36, Array.from({ length: 7 }, (_, at) => `${(at + 1) * JACK_ANGLE_STEP}°`)));
    add(dial(JACK_TEST.pace, 'Vitesse', 8.29, 0.36, JACK_PACES.map(pace => `${String(pace).replace('.', ',')} s`)));
    add(board(JACK_TEST.board, 'Plateforme à vérins', ['Tournez les trois boutons.', 'Puis montez dessus.'], [7.85, 1.05, WALL / 2 + 0.006], '+z', 1.1));
  },
} satisfies ComplexePart;
