// Complexe, lot OBJETS-NIVEAUX-2 (docs/206): the objects made for levels 1 and 2, now in the library.
// In the grand hall's south-west corner, a curtain two thirds open. The low plinth carries
// the dark room's boxes in place of its pallet (the map is at its limit of objects; two barrels went too).
import { withFormChange } from '../../../forms';
import type { ComplexePart } from '../commun';

export const DISPLAY_43 = { curtain: 'objets-rideau', plinth: 'objets-socle' } as const;

/** Low and wide: the top of the pallet it replaces. */
const PLINTH = [['w', 0.96], ['h', 0.15], ['d', 0.76], ['style', 3]] as const;

export default {
  entities: ({ put }) => {
    put('form:curtain', DISPLAY_43.curtain, 'Rideau ouvert aux deux tiers', [1.35, 11.8], {});
    put('form:plinth', DISPLAY_43.plinth, 'Socle réglable sous les cartons', [9.8, 4], { color: '#5a3d66' });
  },
  finish: room => ({ ...room, entities: room.entities.map(entity =>
    entity.id === DISPLAY_43.curtain ? withFormChange(entity, { param: ['open', 0.66] })
    : entity.id === DISPLAY_43.plinth ? PLINTH.reduce((made, param) => withFormChange(made, { param: [...param] }), entity) : entity) }),
} satisfies ComplexePart;
