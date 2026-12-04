import type { Entity } from './room';

type Vec3 = [number, number, number];
export type Side = '+x' | '-x' | '+z' | '-z';
export type Swing = { readonly hinge: Side; readonly toward: Side };

/** Duration of a door's motion as drawn when the room does not say (s). */
export const DOOR_SECONDS = 0.8;

const unit = (side: Side): [number, number] => {
  const sign = side[0] === '+' ? 1 : -1;
  return side[1] === 'x' ? [sign, 0] : [0, sign];
};

/**
 * Where a hinged leaf turns and where it stands open (docs/engine/28). The leaf of size `size`
 * centred on `position` turns by 90° about the vertical through its hinge edge, towards `toward`:
 * open, it is again an axis-aligned box (its width and depth swapped), so collisions, sight and
 * terrain keep their boxes. `sign` is the three.js `rotation.y` direction of the opening.
 */
export function swingGeometry(position: readonly number[], size: readonly number[], swing: Swing) {
  const [hx, hz] = unit(swing.hinge);
  const [tx, tz] = unit(swing.toward);
  const length = hx !== 0 ? size[0]! : size[2]!;
  const thickness = hx !== 0 ? size[2]! : size[0]!;
  const hinge: Vec3 = [position[0]! + hx * length / 2, position[1]!, position[2]! + hz * length / 2];
  const open: Vec3 = [hinge[0] + tx * length / 2, position[1]!, hinge[2] + tz * length / 2];
  const openSize: Vec3 = hx !== 0 ? [thickness, size[1]!, length] : [length, size[1]!, thickness];
  // rotation.y = +90° takes +x to −z and +z to +x: the leaf (hinge → centre, −h) must end on t.
  const [ux, uz] = [-hx, -hz];
  const sign: 1 | -1 = uz * tx - ux * tz > 0 ? 1 : -1;
  return { hinge, open, openSize, sign };
}

/** Far below the floor: where a collision state of a hinged door waits while the other holds. */
const AWAY = 1000;

/**
 * The two collision states of a hinged door, as sliding bodies of the same id: the closed leaf
 * leaves (travels far below the floor) when the door opens, the open leaf comes from there. Both
 * keep the door's mechanism type, so the world moves them by its usual door rule; nothing else in
 * the collisions, sight lines or terrain needs to know about hinges.
 */
export function swingBodies(entity: Entity): Entity[] {
  const mechanism = entity.mechanism;
  if (mechanism?.type !== 'door' || !mechanism.swing) return [entity];
  const { open, openSize } = swingGeometry(entity.position, entity.size, mechanism.swing);
  const { swing: _swing, ...sliding } = mechanism;
  void _swing;
  return [
    { ...entity, mechanism: { ...sliding, travel: [0, -AWAY, 0] } },
    { ...entity, position: [open[0], open[1] - AWAY, open[2]], size: openSize, mechanism: { ...sliding, travel: [0, AWAY, 0] } },
  ];
}
