/**
 * The models of the kit whose joints an animation drives. Their joints are in `kit-joints.ts`, which
 * only the ateliers and what draws these models load: the game reads this list alone.
 */
const JOINTED: readonly string[] = ['clerk-station', 'quadruped', 'z-pet'];
export const hasKitJoints = (model: string | undefined) => model !== undefined && JOINTED.includes(model);
