type Vec3 = readonly [number, number, number];

/**
 * Where the AGI-R console screen sits inside its entity box (local axes, front facing +Z). Shared
 * by the chassis builder and the runtime screen so the dynamic picture always fits the bezel,
 * whatever the console size.
 */
export function consoleScreenRect([w, h, d]: Vec3) {
  return {
    center: [0, -h / 2 + 0.55 * h, 0.36 * d] as [number, number, number],
    width: 0.54 * w,
    height: 0.36 * h,
  };
}
