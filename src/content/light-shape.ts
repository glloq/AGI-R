/**
 * How a lamp looks, derived from how it acts (docs/engine/23, ADR 0057). The logic lights a point
 * inside a sharp cone and up to the range (`runtime/lighting.ts`); the renderer fades a lamp out
 * across the edge of its cone and towards the end of its range. Given the same numbers, the
 * renderer went dark exactly where the logic stopped: a sensor at the edge of a cone, or at the
 * end of the range, was active without looking lit.
 *
 * The visual cone and range are therefore wider than the logical ones, so that the logical limit
 * falls in the middle of the fade: half of the full light at the edge of the cone, a third at the
 * end of the range. Pure: the renderer reads these shapes, the logic never does.
 */

/** Soft edge of a room spot: share of its visual angle over which the light fades out (0.35 → 0.5, lot GR-5e, docs/61: softer circles of light). */
export const SPOT_PENUMBRA = 0.5;
/** Soft edge of R-01's head lamp. */
export const HEAD_LAMP_PENUMBRA = 0.6;
/** The logical range, as a share of the visual one. */
export const RANGE_SHARE = 0.8;
/** Widest half-angle the renderer takes for a spot. */
const WIDEST = Math.PI / 2 - 0.01;

/**
 * Half-angle given to the renderer: the one whose fade leaves exactly half of the light at the
 * logical half-angle (the fade is a smoothstep between two cosines: its middle is the mean of
 * the cosines of the visual cone and of its full-light cone). Found by bisection; a cone the
 * renderer cannot widen enough keeps the widest one.
 */
export function visualAngle(angle: number, penumbra: number) {
  const target = Math.cos(angle);
  const middle = (outer: number) => (Math.cos(outer) + Math.cos(outer * (1 - penumbra))) / 2;
  let narrow = angle;
  let wide = Math.min(WIDEST, angle / (1 - penumbra));
  if (middle(wide) > target) return wide;
  for (let step = 0; step < 40; step++) {
    const half = (narrow + wide) / 2;
    if (middle(half) > target) narrow = half;
    else wide = half;
  }
  return (narrow + wide) / 2;
}

/** Range given to the renderer: the logical range falls where a third of the light is left. */
export const visualRange = (range: number) => range / RANGE_SHARE;

/**
 * The lamp of a room (every point lamp, lot LUMIERE-3, docs/170, ADR 0242) lights like a panel, not
 * like a point: its light stops growing within a soft core around it, and its end fades with the
 * squared distance. A point drew a white disc on the ceiling over the lamp and rings on the wall
 * beside it. One law for the lamps lit per pixel and at the vertices, without a power.
 */
export const LAMP_CORE = 0.195;
/** The logical range as a share of the visual one: again where a third of the window is left. */
export const LAMP_RANGE_SHARE = 0.65;
export const lampRange = (range: number) => range / LAMP_RANGE_SHARE;

/** Share of a room lamp's light at `distance` for its visual range (written again in GLSL: `lampLaw`). */
export function lampFalloff(distance: number, range: number) {
  const window = Math.max(0, 1 - (distance / range) ** 2);
  return window * window * distance / (distance * distance + (LAMP_CORE * range) ** 2);
}

/** Decay of the spots, and of the point lamps before the soft core. */
export const SPOT_DECAY = 1.2;
/**
 * Share of its light a lamp of the ceiling sends above itself (a panel, a strip, a shade look
 * down): the ceiling over a hanging lamp keeps no bright patch. The fade takes a metre of height.
 */
export const LAMP_UP = 0.3;
/** Brings a room lamp to about the light a room had before the soft core (docs/170 § 3): equal at 80 % of its range. */
export function lampGain(range: number) {
  const middle = 0.8 * range;
  return rangeWindow(middle, visualRange(range)) / middle ** SPOT_DECAY / lampFalloff(middle, lampRange(range));
}

/**
 * Share of a lamp's light left at `distance` by the renderer's range window
 * (three: `getDistanceAttenuation`, the factor on top of the decay with distance).
 */
export function rangeWindow(distance: number, range: number) {
  const ratio = distance / range;
  return ratio >= 1 ? 0 : (1 - ratio ** 4) ** 2;
}

/**
 * Share of a spot's light left at `offAxis` radians from its axis (three: `getSpotAttenuation`,
 * a smoothstep between the cosines of the visual cone and of its full-light cone).
 */
export function coneFade(offAxis: number, angle: number, penumbra: number) {
  const outer = Math.cos(angle);
  const inner = Math.cos(angle * (1 - penumbra));
  const t = Math.min(1, Math.max(0, (Math.cos(offAxis) - outer) / (inner - outer)));
  return t * t * (3 - 2 * t);
}
