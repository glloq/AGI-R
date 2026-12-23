/**
 * The family « photo et optique » (lot OPTIM-2d, docs/119, ADR 0191): beams through mirrors and
 * lenses, photo projections and their images, what a photo shows. Loaded on demand like the other
 * families (`families.ts`): before the first room when the visit has an optical or photo mechanism,
 * or a robot that may use its camera or its projector (a capability the level does not switch off).
 */
export { followRay, lights as photoLights, photoProjections, projectorFrame, slideRay } from './optics/photo-path';
export { traceOptics } from './optics/trace';
export { opticalScene } from './optics/elements';
export { contentLuminance } from './optics/photo-content';
export { matches } from './optics/spectrum';
export { FRAMES, frameThrow, photographedClues, photographedImages, snapProjection } from './photo-match';
export { fixedProjectorFrame, PhotoProjectors, shareProjections } from './photo-projectors';
export { RobotProjector } from './robot-projector';
