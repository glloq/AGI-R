/** The family « machines » (lot OPTIM-5, docs/153): lifts, belts, surveillance cameras, printers, counters (docs/197) and Z-PETs (docs/199), on demand together. */
import { curveHeight, curveLean, curveStep, slipSpeed } from '../content/belt-curve';
import { curves } from './terrain';

export { Elevators } from './elevators';
export { Conveyors } from './animation/conveyors';
export { Cameras, Printers } from './surveillance';
export { Clerks } from './clerks';
export { ZPets } from './z-pets';

// Belts that turn (docs/223): the ground asks them for their surface.
curves.belt = { curveHeight, curveLean, curveStep, slipSpeed };
