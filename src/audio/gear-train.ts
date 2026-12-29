/**
 * R-01's track motors (MOTEUR-1, docs/237; greg, 2026-12-29: « le rendre plus réaliste »): a small
 * geared motor heard through the robot's shell. As for the floors, what turns is one relief read as
 * fast as it turns: every knock of its collector and every tooth of its gears at its true place, none
 * quite like its neighbour. The shell after it does not move: its resonances stay while the pace
 * changes, which is what tells a machine from a synthesiser note.
 */
export interface GearTrain {
  /** Turns a second of the rotor at full speed. */
  readonly rotor: number;
  /** Knocks of the collector: how strong, and how uneven one turn is (0 to 1). */
  readonly collector: readonly [gain: number, uneven: number];
  /** Each gear, from the motor to the track: its turns per turn of the rotor, its teeth, how strong, how long a tooth knocks (s at full speed). */
  readonly gears: readonly (readonly [ratio: number, teeth: number, gain: number, seconds: number])[];
  /** The brushes' rustle, let through at each knock of the collector. */
  readonly brushes: number;
  /** The shell: its low-pass creeping and at full speed (Hz), and its resonances (Hz, sharpness, dB). */
  readonly shell: { readonly top: readonly [number, number]; readonly rings: readonly (readonly [hz: number, q: number, db: number])[] };
  /** Loudness at full speed. */
  readonly gain: number;
}

/** A small, fine mechanism, light and lively: greg's choice of three, 2026-12-29. */
export const GEARS: GearTrain = {
  rotor: 64,
  collector: [0.13, 0.35],
  gears: [[1 / 3, 14, 0.24, 0.0016], [1 / 18, 16, 0.42, 0.003]],
  brushes: 0.09,
  shell: { top: [700, 1700], rings: [[262, 1.6, 4], [610, 2.6, 6], [1240, 3, 4]] },
  gain: 0.029,
};

/** Turns of the rotor kept: every gear is back at its first tooth. */
export const GEAR_TURNS = 252;
/** Poles of the collector: knocks a turn. */
const POLES = 6;

/** The relief of a gear train, `rate` samples a second at full speed; it loops without a seam. Deterministic. */
export function gearSamples(rate: number, train: GearTrain = GEARS): Float32Array {
  const count = Math.round(GEAR_TURNS / train.rotor * rate), turn = count / GEAR_TURNS;
  const samples = new Float32Array(count);
  let seed = 19122026;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const knock = (at: number, gain: number, length: number) => {
    const from = Math.round(at), over = Math.max(3, Math.round(length));
    // Pushed in, then back past its rest: no click, no offset left behind.
    for (let i = 0; i < over; i++) samples[(from + i) % count]! += 1.5 * gain * Math.sin(2 * Math.PI * i / over) * Math.sin(Math.PI * i / over);
  };
  const [push, uneven] = train.collector;
  const poles = Array.from({ length: POLES }, () => 1 - uneven * random());
  for (let k = 0; k < GEAR_TURNS * POLES; k++) {
    const at = (k + (random() - 0.5) * 0.03) * turn / POLES, gain = push * poles[k % POLES]! * (0.94 + 0.12 * random());
    knock(at, gain, turn / POLES * 0.8);
    // The brush drags as each pole passes under it.
    const from = Math.round(at) + count, length = turn / POLES * 0.6;
    for (let i = 0; i < length; i++) samples[(from + i) % count]! += (random() * 2 - 1) * train.brushes * (1 - i / length) * poles[k % POLES]!;
  }
  for (const [ratio, teeth, gain, seconds] of train.gears) {
    // Each tooth its own wear, and the wheel a little off its centre: once a turn it meshes harder.
    const worn = Array.from({ length: teeth }, () => 0.55 + 0.45 * random()), off = 0.25;
    const turns = GEAR_TURNS * ratio, step = turn / ratio / teeth;
    for (let k = 0; k < Math.round(turns * teeth); k++) {
      const at = (k + (random() - 0.5) * 0.04) * step + count;
      knock(at, gain * worn[k % teeth]! * (1 + off * Math.sin(2 * Math.PI * k / teeth)), seconds * rate);
    }
  }
  return samples;
}

/** Backwards the gears take up their play on the other side: a little slower and duller. */
const REVERSE = 0.93;

/** What a track's motor plays: how fast its gears turn (1: full speed), its low-pass (Hz), and its loudness made up for what the shell keeps at a slow pace. `load` (0 to 1): a slope or a crate slows it down. */
export function gearPace(level: number, reverse = false, boost = false, load = 0) {
  const pace = Math.max(0, level) ** 0.7 * (boost ? 1.18 : 1) * (reverse ? REVERSE : 1) * (1 - 0.12 * load);
  const [low, high] = GEARS.shell.top;
  return { pace, top: (low + (high - low) * Math.min(1, level)) * (reverse ? 0.9 : 1), lift: Math.max(0.3, Math.min(1, pace)) ** -0.35 };
}

/** A motor never turns quite evenly: the drift of its pace at a time (s), each side its own. */
export const gearDrift = (time: number, side: number) => 1 + (side ? 0.012 : -0.006) + 0.008 * Math.sin(time * 4.1 + side * 2) + 0.005 * Math.sin(time * 11.3 + side);
