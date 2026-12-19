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
  grit: 0.12,
  gritBright: 5,
  gritLow: 800,
  gritHigh: 2000,
  /** Clicks of the crackle per second (the rest a faint hiss). */
  crackles: 900,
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

/**
 * SONS-6e (greg, 2026-12-19 1 h 44 : « ça sonne comme un coup de vent… il manque les engrenages et
 * l'effet moteur électrique pour jouet ») : a toy's small brushed motor behind a gearbox, all
 * synthesised, built like the real thing. SONS-6g (greg 1 h 56 : « moteur moins agressif ») : round
 * waves only (triangle and sine), closed filters, a fainter crackle. The rotor turns at `spin` (Hz); its three-pole
 * commutator buzzes at 3 × spin; the pinion (10 teeth) whines at 10 × spin, wobbling once a turn;
 * the reducer's slower stage growls at 2.5 × spin. The brushes' crackle (SONS-2b) stays under it.
 */
export const TOY = {
  /** Rotor speed (Hz): creeping, and what full speed adds; boost and backwards factors. */
  spin: 40,
  spinSpan: 110,
  boost: 1.2,
  reverse: 0.9,
  /** The commutator's buzz: harmonic of the rotor, loudness, low-pass as a multiple of its pitch. */
  buzz: 3,
  buzzGain: 0.011,
  buzzBright: 1.6,
  /** The pinion's whine: harmonic, loudness, how much it wobbles once a turn (0 to 1). */
  pinion: 6,
  pinionGain: 0.0018,
  wobble: 0.6,
  /** The reducer's growl: harmonic, loudness, low-pass (Hz). */
  reducer: 2.5,
  reducerGain: 0.008,
  reducerLow: 600,
} as const;

/** What the toy motor of one track plays at a motor level: rotor speed and its voices' pitches. */
export function toyMotor(level: number, reverse: boolean, boost: boolean) {
  const spin = (TOY.spin + TOY.spinSpan * Math.sqrt(Math.max(0, level))) * (boost ? TOY.boost : 1) * (reverse ? TOY.reverse : 1);
  return { spin, buzz: spin * TOY.buzz, pinion: spin * TOY.pinion, reducer: spin * TOY.reducer };
}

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
