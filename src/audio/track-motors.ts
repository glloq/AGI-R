/**
 * The electric motors of R-01's tracks (SONS-1, note 59 of greg): what is heard first when the robot
 * drives, before the rub of the tracks on the floor. One small voice per track, its pitch and
 * loudness following that track's own speed: turning on the spot makes the two tracks sing apart,
 * a track running backwards sounds a little lower.
 * SONS-2 (greg, 2026-12-18: « moteur de drone bien trop agressif ») : the voice is now a small toy
 * motor, a soft rounded whine (a triangle through a gentle low-pass, no resonance), higher and
 * quieter, the two motors almost in tune so they no longer beat like propellers.
 * A few numbers, nothing downloaded.
 */

/** Half the distance between the two tracks (m): a turn speeds one up and slows the other. */
export const TRACK_HALF_GAUGE = 0.16;

export const MOTOR = {
  /** The wave of a motor: a triangle, round, where a saw buzzed (SONS-2). */
  wave: 'triangle' as OscillatorType,
  /** Pitch at rest and what full speed adds (Hz): the whine of a small toy motor. */
  base: 150,
  span: 230,
  /** Loudness of one motor at full speed (the floor's rub stays under it). */
  gain: 0.045,
  /** Speed of a track (m/s) at which its motor is at its loudest and highest. */
  full: 1.2,
  /** Below this speed (m/s) a motor is silent. */
  quiet: 0.03,
  /** Backwards: the pitch drops by this factor and the filter closes a little. */
  reverse: 0.9,
  /** Filter of the whine: its centre is this many times the pitch, closed further backwards. */
  bright: 3,
  brightReverse: 2.3,
  /** Resonance of the filter: none, so no nasal peak (SONS-2, was 2,2). */
  q: 0.7,
  /** The two motors a hair apart (cents): alive, without the drone's beating (was 7). */
  detune: 2,
  /**
   * The crackle of the brushes and the rub of the gears (SONS-2b, greg: « un petit bruit de
   * grésillement/frottement roulement »): a sparse crackle under each motor, its share of the
   * motor's loudness, and its filter's centre as a multiple of the pitch (and its bounds, Hz).
   */
  grit: 0.55,
  gritBright: 7,
  gritLow: 1200,
  gritHigh: 3200,
  /** Clicks of the crackle per second (the rest a faint hiss). */
  crackles: 900,
} as const;

/**
 * SONS-6 (greg, 2026-12-18: « petit moteur électrique voiture télécommandée au max pour les
 * chevilles ») : the motors of the tracks rev like a small RC car pushed to the max. The recorded
 * loop climbs much higher with speed, a thin whine of the motor's windings rides on top of it, the
 * motors spin up quickly when the robot starts and wind down for a moment when it stops (the pitch
 * glides down while the sound fades), a start pulls harder for an instant, and reversing a track
 * clacks its gears.
 */
/** SONS-6b (greg, 2026-12-19: « le bruit du moteur est trop agressif ») : rate, whine and pull toned down. */
export const RC = {
  /** Playback rate of the recorded loop: at the slowest, what full speed adds, boost, backwards. */
  rate: 0.68,
  rateSpan: 0.5,
  rateBoost: 1.1,
  rateReverse: 0.9,
  /** Where the loop's rate falls to while the motor winds down. */
  rateIdle: 0.5,
  /** Low-pass over the recorded loop (Hz): its cutoff at rest and what full speed opens (SONS-6b). */
  softLow: 900,
  softSpan: 1100,
  /** Time constants (s): rising quickly, winding down slower (pitch), fading (loudness). */
  spinUp: 0.07,
  spinDown: 0.24,
  fadeOut: 0.16,
  /** The whine of the windings: pitch at rest and what full speed adds (Hz), boost, loudness. */
  whineBase: 260,
  whineSpan: 520,
  whineBoost: 1.1,
  whineGain: 0.03,
  /** Band-pass of the whine: centre as a multiple of the pitch, resonance. */
  whineBright: 2,
  whineQ: 7,
  /** The reducer's second stage: its whine at this share of the motor's, this share as loud (SONS-6d). */
  reducer: 0.38,
  reducerGain: 1.2,
  /** A start pulls harder: extra loudness for this share of a sudden rise of the level. */
  strain: 0.35,
  /**
   * SONS-6c (greg: « beaucoup plus réaliste », synthèse seulement) : the links of the tracks
   * clatter over the sprockets, one click per link, as fast as the track runs.
   */
  link: 0.03,
  clatterGain: 0.13,
  clatterLow: 700,
  clatterSpan: 1100,
  clatterQ: 1.1,
  /** A track's speed (m/s) under which it is not driving (no clack). */
  clackSpeed: 0.12,
  /** A reversal clacks only if the track drove the other way this recently (s). */
  clackWithin: 0.8,
  /** The clack: loudness, band-pass centre (Hz), length (s). */
  clackGain: 0.09,
  clackCentre: 1500,
  clackSeconds: 0.04,
} as const;

/** The playback rate of the recorded motor loop at a motor level (SONS-6). */
export function recordedRate(level: number, reverse: boolean, boost: boolean) {
  if (level <= 0) return RC.rateIdle;
  return (RC.rate + RC.rateSpan * Math.sqrt(level)) * (reverse ? RC.rateReverse : 1) * (boost ? RC.rateBoost : 1);
}

/** The whine of the windings at a motor level (SONS-6): pitch (Hz), band-pass centre, loudness. */
export function whineLevel(level: number, reverse: boolean, boost: boolean) {
  const pitch = (RC.whineBase + RC.whineSpan * Math.sqrt(Math.max(0, level))) * (boost ? RC.whineBoost : 1) * (reverse ? MOTOR.reverse : 1);
  return { pitch, centre: pitch * RC.whineBright, gain: level > 0 ? RC.whineGain * (0.3 + 0.7 * level) : 0 };
}

/** Links in the shared clatter sample (one second long at rate 1). */
export const CLATTER_LINKS = 40;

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
  const click = Math.ceil(rate * 0.004);
  for (let link = 0; link < CLATTER_LINKS; link++) {
    const at = Math.floor((link + (next() - 0.5) * 0.25) / CLATTER_LINKS * frames + frames) % frames;
    const height = (link % 8 === 0 ? 1 : 0.55) * (0.7 + 0.3 * next());
    for (let i = 0; i < click; i++) data[(at + i) % frames]! += (next() * 2 - 1) * height * Math.exp(-i / (click / 4));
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

/** What one motor plays at a track speed: loudness, pitch (Hz), filter centre (Hz), backwards or not. */
export function motorLevel(speed: number, boost = false) {
  const pace = Math.abs(speed);
  const reverse = speed < 0;
  if (pace < MOTOR.quiet) return { gain: 0, pitch: MOTOR.base, cutoff: MOTOR.base * MOTOR.bright, reverse, level: 0, grit: 0, gritCentre: MOTOR.gritLow };
  const level = Math.min(1, pace / MOTOR.full);
  // The boost (Maj) pushes the motors a little further: higher, not much louder.
  const pitch = (MOTOR.base + MOTOR.span * Math.sqrt(level) * (boost ? 1.25 : 1)) * (reverse ? MOTOR.reverse : 1);
  const gain = MOTOR.gain * (0.35 + 0.65 * level);
  const gritCentre = Math.min(MOTOR.gritHigh, Math.max(MOTOR.gritLow, pitch * MOTOR.gritBright));
  // The crackle grows a little faster than the whine: barely there when creeping, alive at speed.
  return { gain, pitch, cutoff: pitch * (reverse ? MOTOR.brightReverse : MOTOR.bright), reverse, level, grit: gain * MOTOR.grit * (0.4 + 0.6 * level), gritCentre };
}

/**
 * The crackle under a motor (SONS-2b): sparse clicks of random height over a faint hiss, `seconds`
 * long at `rate`. Deterministic (a fixed seed), made once and shared by the two motors.
 */
export function crackleSamples(rate: number, seconds = 0.5, clicks: number = MOTOR.crackles): Float32Array {
  const frames = Math.ceil(rate * seconds);
  const data = new Float32Array(frames);
  const chance = clicks / rate;
  let seed = 7654321;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < frames; i++) {
    const hiss = (next() * 2 - 1) * 0.12;
    data[i] = next() < chance ? (next() * 2 - 1) * (0.5 + next() * 0.5) : hiss;
  }
  return data;
}
