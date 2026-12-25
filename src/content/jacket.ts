/**
 * The trainee's straitjacket when something pulls on it (lots SORTIE-3, SORTIE-4, docs/189): the
 * numbers the drawing (rendering/robot-jacket.ts) and the scene that plays it (maps/camisole.ts)
 * share, so that a gripper drawn by a clip goes exactly as far as the cloth it holds. Metres in the
 * hull's frame (+z is R-01's back), seconds from the gesture.
 */

/** Where a gripper holds it: on its two sides, towards the back; half its width there. */
export const JACKET_GRIP = { y: 0.085, z: 0.075, half: 0.1386 } as const;
/** Pulled in vain: how far the cloth gives, when it slips out of the gripper, when it is at rest again. */
export const TUG = { back: 0.085, up: 0.018, strain: 0.45, release: 0.95, seconds: 1.6 } as const;

/** Share of its stretch at `t` seconds of the failed try: pulled, held trembling, then it snaps back past its place. */
export function tugPull(t: number): number {
  if (t <= 0 || t >= TUG.seconds) return 0;
  if (t < TUG.strain) return Math.sin(t / TUG.strain * Math.PI / 2);
  if (t < TUG.release) return 1 + 0.05 * Math.sin((t - TUG.strain) * 60);
  const after = t - TUG.release;
  return Math.cos(after * 26) * Math.exp(-7 * after) * (1 - after / (TUG.seconds - TUG.release));
}

/** How much a point of the jacket follows the pull: its two front tips stay, all that is held goes. */
export function tugShare(z: number): number {
  const t = Math.max(0, Math.min(1, (z + 0.19) / 0.19));
  return t * t * (3 - 2 * t);
}
