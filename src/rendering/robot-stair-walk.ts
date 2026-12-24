/**
 * PROTOTYPE, not for merging (study « monter les escaliers humains en marchant », 2026-12-24,
 * preview branch asked by greg): where the humanoid puts its feet on a flight of human steps. One foot, then the other, onto each step: the lead foot
 * rides the nosing line up a step (its track pitched to the flight), the body goes up on that leg
 * while the other foot follows. Pure numbers, no Three.js, no clock: the pose only depends on where
 * the robot is along the flight, so it plays backwards going down and stands still when the robot does.
 */

/** A flight: the height and the depth of a step (m), how many of them. */
export interface StairFlight { readonly riser: number; readonly tread: number; readonly steps: number }

/** One foot, from where it stands under the robot on flat ground (m, the robot's frame; rad, nose up). */
export interface FootPose { up: number; ahead: number; pitch: number }

export interface StairPose {
  /** The hull, from where it stands on flat ground (m, the robot's frame). */
  hull: { lift: number; ahead: number };
  /** The lead foot (left), then the one that follows. */
  feet: [FootPose, FootPose];
}

/** Half a track's length and how far its nose stays from the next riser (m). */
const HALF_TRACK = 0.205;
const CLEAR = 0.01;
/**
 * The gait over one step (shares of the way from a step to the next): the lead foot lands at `land`,
 * the other one leaves at `leave`; the hull is `across` ahead of the lower foot by then (m), and
 * goes up from `rise[0]` to `rise[1]` after coming down by `dip` (m) while the lead foot goes up.
 * The feet come off the step by `lift` (m) to ride the nosings. Chosen so that the leg still reaches
 * with the hip 2 cm off ahead or behind and 1 cm up or down (the sway of the hull).
 */
const GAIT = { land: 0.42, leave: 0.5, across: 0.12, rise: [0.5, 0.97], dip: 0.02, lift: 0.06 } as const;

const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };

/**
 * The pose at `along` (m, the robot's centre from the first riser, along the flight) when the game
 * holds the robot `height` above the foot of the flight. Undefined before the last step's depth
 * ahead of the flight: the robot rolls as usual. Once both feet are at the top, its usual stance,
 * held as long as it is asked (the suspension would still pitch the tracks over the last nosing).
 * `weight` (0..1): how much of it is taken (the robot askew on the flight goes back to its tracks).
 */
export function stairWalk(flight: StairFlight, along: number, height: number, out: StairPose, weight = 1): StairPose | undefined {
  if (!(weight > 0)) return undefined;
  const { riser, tread, steps } = flight;
  // Where the ankle stands on a step, from its riser: the track's nose just short of the next one.
  const stand = Math.max(tread / 2 - HALF_TRACK, Math.min(tread / 2, tread - HALF_TRACK - CLEAR));
  // Steps climbed so far: 0 with both feet on the floor before the first riser.
  const s = (along + tread - stand) / tread;
  if (!(s > 0)) return undefined;
  const [lead, trail] = out.feet;
  if (s >= steps) {
    const top = (steps * riser - height) * Math.min(1, weight);
    out.hull.ahead = lead.ahead = trail.ahead = 0;
    out.hull.lift = lead.up = trail.up = top;
    lead.pitch = trail.pitch = 0;
    return out;
  }
  const step = Math.floor(s);
  const u = s - step;
  const slope = Math.atan2(riser, tread);
  const base = step * riser - height;
  const swing = (t: number, foot: FootPose) => {
    const off = smooth(t / 0.2) * (1 - smooth((t - 0.8) / 0.2));
    const e = smooth((t - 0.15) / 0.7);
    foot.ahead = tread * (e - u);
    foot.up = base + riser * e + GAIT.lift * off;
    foot.pitch = slope * off;
  };
  if (u < GAIT.land) swing(u / GAIT.land, lead);
  else { lead.ahead = tread * (1 - u); lead.up = base + riser; lead.pitch = 0; }
  if (u < GAIT.leave) { trail.ahead = -tread * u; trail.up = base; trail.pitch = 0; }
  else swing((u - GAIT.leave) / (1 - GAIT.leave), trail);
  // The hull: over the lower foot while the lead foot goes up, then across and up on the lead leg.
  const across = u < GAIT.land ? GAIT.across * smooth(u / GAIT.land)
    : u < GAIT.leave ? GAIT.across
      : GAIT.across + (tread - GAIT.across) * smooth((u - GAIT.leave) / (GAIT.rise[1] - GAIT.leave));
  out.hull.ahead = across - tread * u;
  out.hull.lift = base - GAIT.dip * smooth(u / GAIT.land) + (riser + GAIT.dip) * smooth((u - GAIT.rise[0]) / (GAIT.rise[1] - GAIT.rise[0]));
  if (weight < 1) {
    out.hull.ahead *= weight;
    out.hull.lift *= weight;
    for (const foot of out.feet) {
      foot.up *= weight;
      foot.ahead *= weight;
      foot.pitch *= weight;
    }
  }
  return out;
}

export const newStairPose = (): StairPose => ({ hull: { lift: 0, ahead: 0 }, feet: [{ up: 0, ahead: 0, pitch: 0 }, { up: 0, ahead: 0, pitch: 0 }] });
