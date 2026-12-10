export const MIN_SOUND_REACH = 0.5;
export const MAX_SOUND_REACH = 50;

type Point3 = readonly [number, number, number];

/** Linear falloff from the source, evaluated once per sound trigger. */
export function soundGainAt(source: Point3, listener: Point3, gain: number, reach?: number) {
  if (reach === undefined || gain === 0) return gain;
  const x = listener[0] - source[0];
  const y = listener[1] - source[1];
  const z = listener[2] - source[2];
  const squared = x * x + y * y + z * z;
  return squared >= reach * reach ? 0 : gain * (1 - Math.sqrt(squared) / reach);
}
