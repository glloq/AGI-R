// Complexe, lot OBJETS-NIVEAUX-2 (docs/206): the objects made for levels 1 and 2, now in the library.
// On the hall's west wall, over the program's two lamps, the big clock shows a memory of the level (the
// program's total). In the grand hall's south-west corner: a letter cube on a plinth before a curtain
// two thirds open, and the eye board, its lines smaller and smaller.
import { stagePrefabs } from '../../../stage-prefabs';
import { withFormChange } from '../../../forms';
import type { Entity } from '../../../room';
import { WALL, type ComplexePart } from '../commun';
import { onWestWall } from './99-actionneurs';
import { PROGRAMME } from './99-programme';

export const DISPLAY_43 = { clock: 'objets-horloge', curtain: 'objets-rideau', plinth: 'objets-socle', cube: 'objets-cube', board: 'objets-planche' } as const;

/** The eye test of the library, turned to the east against the west wall at `z`. */
const eyeTest = (z: number): Entity[] => (stagePrefabs['eye-test'].entities as readonly Entity[]).map(entity => ({
  ...entity, id: entity.id === 'board' ? DISPLAY_43.board : `${DISPLAY_43.board}-${entity.id}`,
  position: [WALL / 2 + entity.position[2], entity.position[1], z - entity.position[0]],
  ...(entity.mechanism?.type === 'decal'
    ? { size: [entity.size[2], entity.size[1], entity.size[0]], mechanism: { ...entity.mechanism, facing: '+x' } }
    : { size: [entity.size[2], entity.size[1], entity.size[0]], yaw: 1 }),
} as Entity));

export default {
  entities: ({ add, put }) => {
    const clock = onWestWall('kit:race-clock', DISPLAY_43.clock, 'Grand chronomètre : total du programme', 3.3, 1.75);
    add({ ...clock, mechanism: { type: 'count', memory: PROGRAMME.total } as Entity['mechanism'] });
    put('form:curtain', DISPLAY_43.curtain, 'Rideau ouvert aux deux tiers', [1.35, 11.8], {});
    put('form:plinth', DISPLAY_43.plinth, 'Socle réglable', [1.35, 11.1], { color: '#5a3d66' });
    put('kit:letter-block', DISPLAY_43.cube, 'Cube géant', [1.35, 11.1], { size: [0.5, 0.5, 0.5], parent: DISPLAY_43.plinth } as Partial<Entity>);
    add(...eyeTest(9.4));
  },
  finish: room => {
    const plinth = room.entities.find(entity => entity.id === DISPLAY_43.plinth)!;
    return { ...room, entities: room.entities.map(entity =>
      entity.id === DISPLAY_43.curtain ? withFormChange(entity, { param: ['open', 0.66] })
      : entity.id === DISPLAY_43.cube ? { ...entity, position: [entity.position[0], plinth.position[1] + plinth.size[1] / 2 + 0.25, entity.position[2]] } : entity) };
  },
} satisfies ComplexePart;
