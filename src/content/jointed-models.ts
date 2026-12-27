import { MOVING_MACHINES } from './moving-machines';

/**
 * The models of the kit whose joints an animation drives: all that move by themselves, and the orange
 * arm. Their joints are in `kit-joint-list.ts`, which only the ateliers and what
 * draws these models load: the game reads this list alone.
 */
const JOINTED: readonly string[] = [...MOVING_MACHINES, 'robot-arm'];
export const hasKitJoints = (model: string | undefined) => model !== undefined && JOINTED.includes(model);
