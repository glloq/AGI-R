/**
 * Constants of the pushed blocks that the world and the inspector read without loading their
 * mechanism (ADR 0151: `push-blocks` is a family loaded on demand).
 */
/** Default step of one press of E (v39, ADR 0086): fine placement, 5 cm. */
export const PUSH_STEP = 0.05;
/** Range of the step an author may give a block (`mechanism.step`), in metres. */
export const PUSH_STEP_RANGE = [0.02, 0.1] as const;
/** Top speed of the robot while it pushes a block by driving into it (m/s, ADR 0086). */
export const PUSH_SPEED = 0.45;
