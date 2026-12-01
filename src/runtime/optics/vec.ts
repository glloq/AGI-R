/** Small 3D vector helpers shared by the optical layer (plain tuples, no allocation-free tricks). */
export type Vec3 = [number, number, number];
export type ReadVec3 = readonly [number, number, number];

export const add = (a: ReadVec3, b: ReadVec3, scale = 1): Vec3 => [a[0] + b[0] * scale, a[1] + b[1] * scale, a[2] + b[2] * scale];
export const sub = (a: ReadVec3, b: ReadVec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: ReadVec3, factor: number): Vec3 => [a[0] * factor, a[1] * factor, a[2] * factor];
export const dot = (a: ReadVec3, b: ReadVec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: ReadVec3, b: ReadVec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: ReadVec3) => Math.hypot(a[0], a[1], a[2]);
export function normalize(a: ReadVec3): Vec3 {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
/** Mirror image of direction `d` on a plane of unit normal `n`. */
export function reflect(d: ReadVec3, n: ReadVec3): Vec3 {
  const projection = 2 * dot(d, n);
  return [d[0] - projection * n[0], d[1] - projection * n[1], d[2] - projection * n[2]];
}
/** Mirror image of point `p` on the plane through `centre` of unit normal `n`. */
export function reflectPoint(p: ReadVec3, centre: ReadVec3, n: ReadVec3): Vec3 {
  return add(p, n, -2 * dot(sub(p, centre), n));
}
