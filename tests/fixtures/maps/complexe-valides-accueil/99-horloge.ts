// The big clock of lot OBJETS-NIVEAUX-2 (docs/206): over the programme's two lamps, it shows the programme's total.
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { onWestWall } from './99-actionneurs';
import { PROGRAMME } from './99-programme';

export const CLOCK = 'objets-horloge';

export default {
  entities: ({ add }) => {
    const clock = onWestWall('kit:race-clock', CLOCK, 'Grand chronomètre : total du programme', 3.3, 1.75);
    add({ ...clock, mechanism: { type: 'count', memory: PROGRAMME.total } as Entity['mechanism'] });
  },
} satisfies ComplexePart;
