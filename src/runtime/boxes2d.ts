/**
 * Boxes seen from above, turned about the vertical (ADR 0151) : the footprint of a pushed block
 * that has pivoted, and of R-01 against it. Pure, no allocation: results go in a caller's object.
 *
 * A box turned by `yaw` has its local axes along (cos, −sin) and (sin, cos) in (x, z): the same
 * turn as Three.js `rotation.y`, so the view turns the block's model by the same angle.
 */

/** Where two boxes meet: the normal from the first into the second, how deep, and a contact point. */
export interface BoxContact {
  nx: number;
  nz: number;
  depth: number;
  px: number;
  pz: number;
  /** Span of the contact along the tangent (−nz, nx): one value for a corner, a segment for two flat faces. */
  t0: number;
  t1: number;
}

/** Half width along x of a box of half sizes (hx, hz) turned by `yaw`. */
export const extentX = (hx: number, hz: number, yaw: number) => hx * Math.abs(Math.cos(yaw)) + hz * Math.abs(Math.sin(yaw));
/** Half depth along z of the same box. */
export const extentZ = (hx: number, hz: number, yaw: number) => hx * Math.abs(Math.sin(yaw)) + hz * Math.abs(Math.cos(yaw));

const halfOn = (ax: number, az: number, hx: number, hz: number, c: number, s: number) => hx * Math.abs(ax * c - az * s) + hz * Math.abs(ax * s + az * c);
const corners = new Float64Array(8);

function cornersOf(cx: number, cz: number, hx: number, hz: number, c: number, s: number) {
  for (let i = 0; i < 4; i++) {
    const lx = (i === 0 || i === 3 ? -hx : hx);
    const lz = (i < 2 ? -hz : hz);
    corners[i * 2] = cx + lx * c + lz * s;
    corners[i * 2 + 1] = cz - lx * s + lz * c;
  }
}

/**
 * Separating axes of two turned boxes: false when they are apart (or only touch, within `margin`).
 * With `out`, the axis of least overlap is its normal (from a to b), its depth, and the contact
 * point: a corner of one box inside a face of the other, or the middle of two faces flat together.
 */
export function boxesMeet(
  ax: number, az: number, ahx: number, ahz: number, ayaw: number,
  bx: number, bz: number, bhx: number, bhz: number, byaw: number,
  out?: BoxContact, margin = 1e-9,
) {
  const ac = Math.cos(ayaw), as = Math.sin(ayaw), bc = Math.cos(byaw), bs = Math.sin(byaw);
  let best = Infinity;
  for (let k = 0; k < 4; k++) {
    // The two axes of a, then the two of b (one pair is enough when they are turned alike).
    if (k >= 2 && Math.abs(ac * bs - as * bc) < 1e-12) break;
    const c = k < 2 ? ac : bc, s = k < 2 ? as : bs;
    const nx = k % 2 === 0 ? c : s, nz = k % 2 === 0 ? -s : c;
    const gap = nx * (bx - ax) + nz * (bz - az);
    const depth = halfOn(nx, nz, ahx, ahz, ac, as) + halfOn(nx, nz, bhx, bhz, bc, bs) - Math.abs(gap);
    if (depth <= margin) return false;
    if (out && depth < best) {
      best = depth;
      const sign = gap >= 0 ? 1 : -1;
      out.nx = nx * sign; out.nz = nz * sign; out.depth = depth;
    }
  }
  if (!out) return true;
  const nx = out.nx, nz = out.nz;
  // The deepest corners of a along the normal, and the shallowest of b: their span along the
  // tangent; a single corner is the point, two faces flat together meet in the middle of their overlap.
  const tx = -nz, tz = nx;
  cornersOf(ax, az, ahx, ahz, ac, as);
  let deep = -Infinity;
  for (let i = 0; i < 4; i++) deep = Math.max(deep, corners[i * 2]! * nx + corners[i * 2 + 1]! * nz);
  let aMin = Infinity, aMax = -Infinity, aN = 0, aCount = 0;
  for (let i = 0; i < 4; i++) {
    const n = corners[i * 2]! * nx + corners[i * 2 + 1]! * nz;
    if (n < deep - 1e-3) continue;
    const t = corners[i * 2]! * tx + corners[i * 2 + 1]! * tz;
    aMin = Math.min(aMin, t); aMax = Math.max(aMax, t); aN += n; aCount++;
  }
  cornersOf(bx, bz, bhx, bhz, bc, bs);
  let shallow = Infinity;
  for (let i = 0; i < 4; i++) shallow = Math.min(shallow, corners[i * 2]! * nx + corners[i * 2 + 1]! * nz);
  let bMin = Infinity, bMax = -Infinity, bN = 0, bCount = 0;
  for (let i = 0; i < 4; i++) {
    const n = corners[i * 2]! * nx + corners[i * 2 + 1]! * nz;
    if (n > shallow + 1e-3) continue;
    const t = corners[i * 2]! * tx + corners[i * 2 + 1]! * tz;
    bMin = Math.min(bMin, t); bMax = Math.max(bMax, t); bN += n; bCount++;
  }
  let t0: number, t1: number;
  if (bCount === 1 && aCount > 1) t0 = t1 = bMin;
  else if (aCount === 1 && bCount > 1) t0 = t1 = aMin;
  else if (aCount === 1) t0 = t1 = (aMin + bMin) / 2;
  else { t0 = Math.max(aMin, bMin); t1 = Math.max(t0, Math.min(aMax, bMax)); }
  out.t0 = t0;
  out.t1 = t1;
  const t = (t0 + t1) / 2;
  const n = (aN / aCount + bN / bCount) / 2;
  out.px = nx * n + tx * t;
  out.pz = nz * n + tz * t;
  return true;
}
