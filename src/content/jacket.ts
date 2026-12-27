/**
 * The trainee's straitjacket when something pulls on it (lots SORTIE-3, SORTIE-4, docs/189): the
 * numbers the drawing (rendering/robot-jacket.ts) and the scene that plays it (maps/camisole.ts)
 * share, so that a gripper drawn by a clip goes exactly as far as the cloth it holds. Metres in the
 * hull's frame (+z is R-01's back), seconds from the gesture.
 */

/** Where a gripper holds it: on its two sides, towards the back; half its width there. */
export const JACKET_GRIP = { y: 0.085, z: 0.075, half: 0.1386 } as const;
/** Pulled in vain: how far the cloth gives, when it slips out of the gripper, when it is at rest again. */
export const TUG = { back: 0.115, up: 0.03, strain: 0.45, release: 0.95, seconds: 1.6 } as const;

/** Share of its stretch at `t` seconds of the failed try: pulled, held trembling, then it snaps back past its place. */
export function tugPull(t: number): number {
  if (t <= 0 || t >= TUG.seconds) return 0;
  if (t < TUG.strain) return Math.sin(t / TUG.strain * Math.PI / 2);
  if (t < TUG.release) return 1 + 0.04 * Math.sin((t - TUG.strain) * 30);
  const after = t - TUG.release;
  return snapBack(after) * (1 - after / (TUG.seconds - TUG.release));
}

/**
 * Pulled for good (lot SORTIE-5): three heaves, each further, then held trembling at `most` times the
 * failed try's stretch. A gripper takes it at `take`; if none does, it snaps back from `release`.
 */
export const HAUL = { most: 2.1, take: 1.25, release: 1.5, seconds: 2.15 } as const;
/** From, to (s), stretch reached: it gives a little between two heaves. */
const HEAVES = [[0, 0.3, 0.95], [0.3, 0.42, 0.8], [0.42, 0.7, 1.5], [0.7, 0.8, 1.35], [0.8, 1.1, HAUL.most]] as const;

/** The stretch at `t` seconds of the good pull, in the failed try's (1: `TUG.back`). */
export function haulPull(t: number): number {
  if (t <= 0 || t >= HAUL.seconds) return 0;
  if (t >= HAUL.release) return HAUL.most * snapBack(t - HAUL.release) * (1 - (t - HAUL.release) / (HAUL.seconds - HAUL.release));
  let from = 0;
  for (const [start, end, to] of HEAVES) {
    if (t < end) return from + (to - from) * (1 - Math.cos((t - start) / (end - start) * Math.PI)) / 2;
    from = to;
  }
  return HAUL.most + 0.04 * Math.sin((t - 1.1) * 30);
}

/** What is left of a stretch `t` seconds after the cloth goes free: it springs past its shape once. */
export const snapBack = (t: number) => Math.cos(t * 20) * Math.exp(-11 * t);

/** Thrown into a bin: how far it rises above the higher end of its way, its weight (m/s², it hangs a little), its turns. */
export const TOSS = { over: 0.85, gravity: 7, turns: 2 } as const;

/** The throw from one height to another: its speed up, how long it flies (s). */
export function tossFlight(from: number, to: number) {
  const top = Math.max(from, to) + TOSS.over;
  const up = Math.sqrt(2 * TOSS.gravity * (top - from));
  return { up, seconds: up / TOSS.gravity + Math.sqrt(2 * (top - to) / TOSS.gravity) };
}

/**
 * Off R-01, the empty jacket folds up (greg, 2026-12-27: its inside, drawn for nobody, must not be
 * seen): its two sleeves close on each other with a crease between them, its hollow back flattens.
 * What the jaws hold stays as wide. The point (x, y, z) at rest, `share` of the way there.
 */
export function jacketFold(x: number, y: number, z: number, share: number): [number, number, number] {
  let [toX, toY, toZ] = [x, y, z];
  if (z < 0.06 && Math.abs(x) < 0.0705) [toX, toY] = [0, y > JACKET_GRIP.y ? y - 0.022 : y + 0.016];
  // The tips, thinner and closer.
  else if (z < -0.1) [toX, toY] = [x * 0.72, y + (JACKET_GRIP.y - y) * 0.15];
  else if (z > 0.18 && z < 0.225) toZ = 0.205;
  return [x + (toX - x) * share, y + (toY - y) * share, z + (toZ - z) * share];
}

/** How much a point of the jacket follows the pull: its two front tips stay, all that is held goes. */
export function tugShare(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 0.19) / 0.19));
  return t * t * (3 - 2 * t);
}
