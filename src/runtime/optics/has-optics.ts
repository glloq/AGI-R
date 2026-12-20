import type { Entity } from '../../content/room';

// Kept apart from the optics (lot OPTIM-2d, docs/119): a world asks it at once, the family of
// photo and optics arrives on demand.
/** Mechanisms that emit, bend, filter or receive light: without any, a room has nothing to trace. */
export const OPTICAL_TYPES: ReadonlySet<string> = new Set(['projector', 'mirror', 'lens', 'optical-filter', 'splitter', 'prism', 'aperture', 'receiver']);

/**
 * Whether `opticalScene` would list anything but blockers for these entities. A room without any
 * such body has no beam and no optic for the robot's projector, whatever moves in it.
 */
export const hasOptics = (entities: readonly Entity[]) => entities.some(entity => entity.mechanism !== undefined && OPTICAL_TYPES.has(entity.mechanism.type));

