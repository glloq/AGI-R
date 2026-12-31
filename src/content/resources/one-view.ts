/**
 * What one picture shows of a room (docs/180): the camera in the middle of the room, turned all
 * round, and the mean of its headings. The dearest heading costs about a quarter more; the limit
 * was set on the same mean, in the largest hall that plays well. On the ground only: pure figures,
 * no camera nor scene.
 */

/** Half of the horizontal field of the game's camera (52° high, on a 16:9 screen), in radians. */
const HALF_FIELD = Math.atan(Math.tan(26 * Math.PI / 180) * 16 / 9);
const HEADINGS = 24;

/**
 * How many times more triangles the game draws than the edit view, which has neither the outlines
 * nor the faces cut for the lamps: the middle of the rooms of the Usine and of Complexe (docs/180),
 * R-01 left out: it is the same in both views.
 * Used for a room until it has been seen in play, then its own ratio is.
 */
export const DRAWN_IN_PLAY = 3;

/** A thing drawn: its place on the ground (m) and its cost; no place: it is in every picture. */
export interface Seen {
  readonly at?: { readonly x: number; readonly z: number; readonly radius: number } | undefined;
  readonly cost: number;
}

/** The mean cost of the pictures taken all round from a point of the ground. */
export function meanView(from: readonly [number, number], items: readonly Seen[]): number {
  let sum = 0;
  for (let step = 0; step < HEADINGS; step++) {
    const heading = step / HEADINGS * 2 * Math.PI;
    // Inward normals of the two sides of the field.
    const [ax, az] = [Math.sin(HALF_FIELD + heading), Math.cos(HALF_FIELD + heading)];
    const [bx, bz] = [Math.sin(HALF_FIELD - heading), Math.cos(HALF_FIELD - heading)];
    for (const { at, cost } of items) {
      if (at) {
        const [x, z] = [at.x - from[0], at.z - from[1]];
        if (x * ax - z * az < -at.radius || x * bx + z * bz < -at.radius) continue;
      }
      sum += cost;
    }
  }
  return Math.round(sum / HEADINGS);
}
