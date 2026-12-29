/**
 * How the motors of R-01's tracks follow it (SONS-1, note 59 of greg): what is heard first when the
 * robot drives, before the rub of the tracks on the floor. One voice per track, its pace and loudness
 * following that track's own speed: turning on the spot makes the two tracks sing apart. What a motor
 * sounds like is in `gear-train.ts` (MOTEUR-1).
 */

/** Half the distance between the two tracks (m): a turn speeds one up and slows the other. */
export const TRACK_HALF_GAUGE = 0.16;

export const MOTOR = {
  /** Loudness of one motor at full speed (the floor's rub stays under it). */
  gain: 0.045,
  /** Speed of a track (m/s) at which its motor is at its loudest and highest. */
  full: 1.2,
  /** Below this speed (m/s) a motor is silent. */
  quiet: 0.03,
  /** Resonance of the shell's low-pass: none, so no nasal peak (SONS-2). */
  q: 0.7,
} as const;

/**
 * SONS-6 (greg, 2026-12-18: « petit moteur électrique voiture télécommandée au max pour les
 * chevilles ») : how the motors of the tracks move. They spin up quickly when the robot starts and
 * wind down for a moment when it stops (the pitch glides down while the sound fades), a start
 * pulls harder for an instant, the track links clatter, and reversing a track clacks its gears.
 */
export const RC = {
  /** Time constants (s): rising quickly, winding down slower (pitch), fading (loudness). */
  spinUp: 0.07,
  spinDown: 0.24,
  fadeOut: 0.16,
  /** A start pulls harder: extra loudness for this share of a sudden rise of the level. */
  strain: 0.35,
  /**
   * SONS-6c (greg: « beaucoup plus réaliste », synthèse seulement) : the links of the tracks
   * clatter over the sprockets, one click per link, as fast as the track runs.
   */
  link: 0.1,
  clatterGain: 0.22,
  clatterLow: 260,
  clatterSpan: 200,
  clatterQ: 0.5,
  /** A track's speed (m/s) under which it is not driving (no clack). */
  clackSpeed: 0.12,
  /** A reversal clacks only if the track drove the other way this recently (s). */
  clackWithin: 0.8,
  /** The clack: loudness, band-pass centre (Hz), length (s). */
  clackGain: 0.09,
  clackCentre: 1500,
  clackSeconds: 0.04,
} as const;

/** Links in the shared clatter sample (one second long at rate 1). */
export const CLATTER_LINKS = 12;

/** The clatter's playback rate at a track speed (m/s): one click per link passing. */
export function clatterRate(speed: number) {
  return Math.max(0.05, Math.abs(speed) / (RC.link * CLATTER_LINKS));
}

/**
 * The clatter of the track links (SONS-6c): `CLATTER_LINKS` short clicks over one second, each a
 * few milliseconds of decaying noise, slightly uneven in time and height, every eighth (the
 * sprocket's tooth) a little louder. Deterministic, made once.
 */
export function clatterSamples(rate: number): Float32Array {
  const frames = Math.ceil(rate);
  const data = new Float32Array(frames);
  let seed = 2468013;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const click = Math.ceil(rate * 0.018);
  for (let link = 0; link < CLATTER_LINKS; link++) {
    const at = Math.floor((link + (next() - 0.5) * 0.08) / CLATTER_LINKS * frames + frames) % frames;
    const height = (link % 4 === 0 ? 1 : 0.6) * (0.85 + 0.15 * next());
    // SONS-6j (greg: « assourdis ») : a soft rise, no sharp edge, a muffled knock.
    const rise = click * 0.2;
    for (let i = 0; i < click; i++) data[(at + i) % frames]! += (next() * 2 - 1) * height * Math.min(1, i / rise) * Math.exp(-i / (click / 3));
  }
  return data;
}

/** Extra loudness of a motor whose level jumped from `before` to `after` in one frame (a start pulls). */
export function motorStrain(before: number, after: number) {
  return 1 + RC.strain * Math.max(0, Math.min(1, (after - before) * 4));
}

/**
 * Watches one track's direction (SONS-6): when it drives again the other way than it last drove
 * (within `RC.clackWithin` seconds), its gears clack once.
 */
export class GearWatch {
  private direction = 0;
  private idle = 0;

  step(speed: number, seconds: number) {
    if (Math.abs(speed) < RC.clackSpeed) {
      this.idle += seconds;
      if (this.idle > RC.clackWithin) this.direction = 0;
      return false;
    }
    this.idle = 0;
    const direction = Math.sign(speed);
    const clack = this.direction !== 0 && direction !== this.direction;
    this.direction = direction;
    return clack;
  }
}

/** The speeds of the left and right tracks (m/s) from the robot's speed and turn rate (left positive). */
export function trackSpeeds(wheel: number, turn: number, half = TRACK_HALF_GAUGE): [number, number] {
  return [wheel - turn * half, wheel + turn * half];
}

/** What one motor does at a track speed: loudness, how fast it turns (0 to 1), backwards or not. */
export function motorLevel(speed: number) {
  const pace = Math.abs(speed);
  const reverse = speed < 0;
  if (pace < MOTOR.quiet) return { gain: 0, level: 0, reverse };
  const level = Math.min(1, pace / MOTOR.full);
  return { gain: MOTOR.gain * (0.35 + 0.65 * level), level, reverse };
}
