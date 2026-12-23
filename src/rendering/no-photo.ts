import type { PhotoProjection, RobotPhoto } from './robot-photo';
import { visuals } from './visuals';

/** A visit where R-01 takes no photo (docs/153): no slot, no picture. */
const NO_PHOTO = {
  selected: 'last', exposure: 'auto', revision: 0,
  disk: () => undefined, select: () => undefined, memorize: () => undefined, undo: () => undefined, setDisk: () => undefined,
  capture: () => undefined, dropPending: () => undefined, settle: () => undefined,
} as unknown as RobotPhoto;

const NO_PROJECTION = {
  mode: 'plain', footprint: 0, drawn: [], clips: [], lights: [],
  setShadowSize: () => undefined, place: () => ({ lit: false, moved: false }), dispose: () => undefined,
} as unknown as PhotoProjection;

/** The robot's pictures, shared by the rooms of a visit. */
export const robotPhoto = (): RobotPhoto => {
  const code = visuals.loaded('photo');
  return code ? new code.RobotPhoto() : NO_PHOTO;
};

/** What projects them in a room. */
export const photoProjection = (room: unknown, ...input: ConstructorParameters<typeof PhotoProjection>): PhotoProjection => {
  const code = visuals.of('photo', room);
  return code ? new code.PhotoProjection(...input) : NO_PROJECTION;
};
