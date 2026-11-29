type Vector = readonly [number, number, number];

/** First contact as a fraction of the segment, including contact at the origin. */
export function intersectBox(start: Vector, end: Vector, center: Vector, size: Vector, margin = 0) {
  let entry = 0;
  let exit = 1;
  for (const axis of [0, 1, 2] as const) {
    const half = size[axis] / 2 + margin;
    const low = center[axis] - half - start[axis];
    const high = center[axis] + half - start[axis];
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 1e-9) {
      if (low > 0 || high < 0) return null;
      continue;
    }
    const first = low / delta;
    const second = high / delta;
    entry = Math.max(entry, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (entry > exit) return null;
  }
  return entry;
}
