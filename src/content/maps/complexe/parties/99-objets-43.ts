// Complexe, lot OBJETS-NIVEAUX-2 (docs/206): the objects made for levels 1 and 2, now in the library.
// On the hall's west wall, over the program's two lamps, the big clock shows a memory of the level (the
// program's total). In the grand hall's south-west corner, a curtain two thirds open. The low plinth carries
// the dark room's boxes in place of its pallet (the map is at its limit of objects; two barrels went too).
import { withFormChange } from '../../../forms';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';
import { onWestWall } from './99-actionneurs';
import { PROGRAMME } from './99-programme';

export const DISPLAY_43 = { clock: 'objets-horloge', curtain: 'objets-rideau', plinth: 'objets-socle' } as const;

/** Low and wide: the top of the pallet it replaces. */
const PLINTH = [['w', 0.96], ['h', 0.15], ['d', 0.76], ['style', 3]] as const;

export default {
  entities: ({ add, put }) => {
    const clock = onWestWall('kit:race-clock', DISPLAY_43.clock, 'Grand chronomètre : total du programme', 3.3, 1.75);
    add({ ...clock, mechanism: { type: 'count', memory: PROGRAMME.total } as Entity['mechanism'] });
    put('form:curtain', DISPLAY_43.curtain, 'Rideau ouvert aux deux tiers', [1.35, 11.8], {});
    put('form:plinth', DISPLAY_43.plinth, 'Socle réglable sous les cartons', [9.8, 4], { color: '#5a3d66' });
  },
  finish: room => ({ ...room, entities: room.entities.map(entity =>
    entity.id === DISPLAY_43.curtain ? withFormChange(entity, { param: ['open', 0.66] })
    : entity.id === DISPLAY_43.plinth ? PLINTH.reduce((made, param) => withFormChange(made, { param: [...param] }), entity) : entity) }),
} satisfies ComplexePart;
