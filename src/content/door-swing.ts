import type { Entity } from './room';

type Vec3 = [number, number, number];
export type Side = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';
export type Swing = { readonly hinge: Side; readonly toward: Side };

/** Duration of a door's motion as drawn when the room does not say (s). */
export const DOOR_SECONDS = 0.8;

const AXES = { x: 0, y: 1, z: 2 } as const;
/** Index of the axis of a side (0 x, 1 y, 2 z) and its sign. */
export const sideAxis = (side: Side) => ({ axis: AXES[side[1] as 'x' | 'y' | 'z'], sign: side[0] === '+' ? 1 : -1 });

/**
 * Where a hinged leaf turns and where it stands open (docs/engine/28). The leaf of size `size`
 * centred on `position` turns by 90° about its hinge line, towards `toward`: the hinge line is the
 * edge of its `hinge` face across the third axis (vertical for a door hinged at ±x or ±z, horizontal
 * for one hinged at ±y, and for a hatch, barrier or drawbridge turning up or down). Open, it is
 * again an axis-aligned box (its sizes along the hinge and opening axes swapped), so collisions,
 * sight and terrain keep their boxes. The turn is `sign` × 90° about world axis `axis` (right hand).
 */
export function swingGeometry(position: readonly number[], size: readonly number[], swing: Swing) {
  const h = sideAxis(swing.hinge);
  const t = sideAxis(swing.toward);
  const axis = (3 - h.axis - t.axis) as 0 | 1 | 2;
  const length = size[h.axis]!;
  const hinge = [...position] as Vec3;
  hinge[h.axis] += h.sign * length / 2;
  const open = [...hinge] as Vec3;
  open[t.axis] += t.sign * length / 2;
  const openSize = [...size] as Vec3;
  openSize[h.axis] = size[t.axis]!;
  openSize[t.axis] = length;
  // A turn of +90° about axis r takes u to r × u: the leaf (hinge → centre, −h) must end on t.
  const u: Vec3 = [0, 0, 0];
  u[h.axis] = -h.sign;
  const r: Vec3 = [0, 0, 0];
  r[axis] = 1;
  const turned = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
  const sign: 1 | -1 = turned[t.axis]! * t.sign > 0 ? 1 : -1;
  return { hinge, open, openSize, axis, sign };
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
