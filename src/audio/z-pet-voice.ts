import { zPetMotors, zPetPhrase } from '../content/z-pet-gestures';
import type { ZPetGesture } from '../content/z-pet';

/*
 * The voice and the little motors of the Z-PET (lot Z-PET-1, docs/199), as made by greg's prototype:
 * the phonemes of its phrases through a worn 5-bit chip (its profile C), and its servos in the brushed
 * style. The game asks for the samples of a whole gesture; nothing is recorded, nothing is downloaded.
 */

/** Samples per second, those of its chip. */
export const Z_PET_RATE = 8000;
const CHIP = { hz: 310, bits: 5, rough: 0.16, band: 2500, nasal: 0.38, dirt: 1.55 };
/** The three resonances of each voiced sound (Hz). */
const FORMANTS: Readonly<Record<string, readonly [number, number, number]>> = {
  a: [780, 1450, 2700], e: [480, 2100, 2900], i: [300, 2450, 3200], o: [480, 950, 2550], u: [320, 850, 2300], m: [280, 1050, 2300], n: [300, 1550, 2500], l: [400, 1400, 2700], w: [300, 750, 2300], r: [430, 1350, 1750], y: [300, 2300, 3100],
};
const FORMANT_LEVEL = [1, 0.72, 0.24] as const, FORMANT_WIDTH = [125, 190, 300] as const;
/** The timbre is worked out this often (samples): it moves slowly, and it is what costs. */
const TIMBRE = 32;
const TURN = 2 * Math.PI;

export interface ZPetVoice {
  /** Semitones. */
  readonly pitch?: number | undefined;
  readonly pace?: number | undefined;
  /** 0: clean; 1: the prototype. */
  readonly grain?: number | undefined;
}
/** The same hiss every time: a gesture is the same sound, played again. */
const hiss = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  return seed / 2147483648;
};
const bell = (x: number) => Math.exp(-0.5 * x * x);

/** What it says during a gesture. */
export function zPetSpeech(gesture: ZPetGesture, { pitch = 0, pace = 1, grain = 1 }: ZPetVoice = {}): Float32Array {
  const parts = zPetPhrase(gesture) ?? [], R = Z_PET_RATE, dirtiness = CHIP.dirt * grain, noise = hiss(7123), top = 2 ** (CHIP.bits - 1) - 1;
  const lengths = parts.map(({ ms }) => Math.round(R * ms / 1000 / pace)), tail = parts.length ? Math.round(R * 0.055) : 0;
  const out = new Float32Array(lengths.reduce((sum, n) => sum + n, 0) + tail);
  let at = 0, phase = 0, hz = CHIP.hz, wow = 0, low = 0, slow = 0, ring1 = 0, ring2 = 0, bed = 0, fast = 0, level = 0, dc = 0;
  const amps: number[] = [];
  const damp = 1 - Math.exp(-TURN * CHIP.band / R);
  parts.forEach(({ sound, tone, level: loud }, j) => {
    const n = lengths[j]!, own = FORMANTS[sound], before = FORMANTS[parts[j - 1]?.sound ?? sound], after = FORMANTS[parts[j + 1]?.sound ?? sound];
    for (let i = 0; i < n; i++) {
      const x = i / n, z = noise();
      const target = CHIP.hz * 2 ** ((pitch + tone + 1.1 * Math.sin(Math.PI * x) - 0.7 * x) / 12);
      hz += (target - hz) * 0.025;
      wow += 0.025 * (noise() - wow);
      phase += TURN * hz / R * (1 + dirtiness * 0.045 * wow);
      let y = 0;
      if (own) {
        if (i % TIMBRE === 0) {
          // From the sound before, towards the one after: its mouth never jumps.
          const from = before ? (1 - Math.min(1, x * 4)) * 0.65 : 0, to = after ? Math.max(0, (x - 0.72) / 0.28) * 0.65 : 0;
          const formants = own.map((value, k) => value + ((before?.[k] ?? value) - value) * from + ((after?.[k] ?? value) - value) * to);
          amps.length = Math.min(18, Math.floor((R / 2 - 100) / hz));
          for (let k = 1; k <= amps.length; k++) {
            let amp = 0.04 + CHIP.nasal * bell((k * hz - 1050) / 230);
            for (let m = 0; m < 3; m++) amp += FORMANT_LEVEL[m]! * bell((k * hz - formants[m]!) / FORMANT_WIDTH[m]!);
            amps[k - 1] = amp / k ** 0.65;
          }
        }
        for (let k = 1; k <= amps.length; k++) y += Math.sin(k * phase + 0.15 * k) * amps[k - 1]!;
        y = y * 0.48 * (1 + CHIP.rough * Math.sin(phase * 0.5)) + z * 0.015;
        if (sound === 'm' || sound === 'n') y *= 0.65;
      } else if ('kbdt'.includes(sound)) {
        y = z * Math.exp(-(((x - 0.68) / 0.16) ** 2)) * 0.42;
        if (sound === 'b' || sound === 'd') y += Math.sin(phase) * 0.07 * (1 - x);
      } else if (sound !== '_') y = z * 0.25 * Math.sin(Math.PI * x);
      const attack = own && before ? 1 : Math.min(1, i / R / 0.009), release = own && after ? 1 : Math.min(1, (n - i) / R / 0.016);
      y *= loud * attack * release;
      // The little loudspeaker, then the worn chip.
      slow += 0.2 * (y - slow);
      low += damp * (y - slow * 0.85 - low);
      const ring = low + 1.35 * ring1 - 0.65 * ring2;
      ring2 = ring1;
      ring1 = ring;
      level += 0.035 * (Math.min(1, Math.abs(y) * 5) - level);
      bed += 0.09 * (z - bed);
      fast += 0.38 * (z - fast);
      const buzz = (0.043 * Math.sin(phase * 0.5) + 0.018 * Math.sin(phase * 0.25)) * (own ? 1 : 0.12);
      const dirt = (buzz * (0.3 + level) + bed * 0.15 + fast * 0.035 + z * 0.009 + Math.sin((at + 1) / R * TURN * 118) * 0.012) * dirtiness * Math.min(1, (at + 1) / (R * 0.018));
      const drive = (low * 0.85 + ring * 0.13 + dirt) * 2.1;
      let v = Math.tanh(drive + 0.12 * dirtiness * drive * drive);
      dc += 0.012 * (v - dc);
      v -= dc;
      out[at++] = Math.round(v * top) / top;
    }
  });
  for (let i = 0; i < tail; i++) {
    bed += 0.09 * (noise() - bed);
    out[at] = (bed * 0.08 + Math.sin(at / R * TURN * 118) * 0.012) * dirtiness * (1 - i / tail);
    at++;
  }
  return out;
}

/** One little motor that turns for `seconds`, under `load`. */
function servo(seconds: number, load: number, grain: number): Float32Array {
  const R = Z_PET_RATE, out = new Float32Array(Math.round(R * (seconds + 0.065))), noise = hiss(12345);
  let phase = 0, gear = 0, low = 0, slow = 0, dc = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / R, x = t / seconds, r = noise();
    const envelope = Math.min(1, t / 0.018) * Math.max(0, Math.min(1, (seconds - t) / 0.035));
    slow += 0.045 * (r - slow);
    const speed = 0.83 * (0.72 + 0.28 * Math.min(1, t / 0.045)) * (1 - 0.24 * Math.max(0, (x - 0.8) * 5));
    phase += TURN * 310 * speed * (1 + 0.07 * slow) / R;
    gear += TURN * 1100 * speed / R;
    const motor = 0.24 * Math.sin(phase) + 0.12 * Math.sin(2 * phase) + 0.07 * Math.sin(3 * phase);
    const teeth = (0.16 * Math.sin(gear) + 0.09 * Math.sin(gear * 1.98)) * (0.7 + 0.3 * Math.sin(phase));
    const pulses = 0.055 * Math.sin(TURN * 50 * t) * (1 + 0.6 * Math.sin(phase));
    const grit = (r * 0.07 + slow * 0.32) * grain * (0.6 + 0.4 * Math.sin(gear));
    const click = (Math.exp(-t * 150) - Math.exp(-t * 500)) * 0.32 * r + Math.exp(-Math.abs(t - seconds) * 180) * r * 0.18;
    low += 0.65 * (Math.tanh((motor + teeth + pulses + grit) * envelope * load * 2.5 + click) - low);
    dc += 0.018 * (low - dc);
    out[i] = (low - dc) * 0.75;
  }
  return out;
}

/** Its motors during a gesture, each where it starts. */
export function zPetServos(gesture: ZPetGesture, { pace = 1, grain = 1 }: ZPetVoice = {}): Float32Array {
  const runs = zPetMotors(gesture).map(({ at, seconds, load }) => ({ at: Math.round(at / pace * Z_PET_RATE), sound: servo(seconds / pace, load, grain) }));
  const out = new Float32Array(Math.max(0, ...runs.map(({ at, sound }) => at + sound.length)));
  for (const { at, sound } of runs) for (let i = 0; i < sound.length; i++) out[at + i] = out[at + i]! + sound[i]!;
  return out;
}

/** How loud each is in the mix: the voice in front, as in the prototype; 10 dB lower than at first, too loud in play (greg, 2026-12-27). */
const VOICE = 0.11, MOTORS = 0.032;
const made = new Map<string, Float32Array>();
/** The samples of a gesture, made once: its voice, its motors, or both. */
export function zPetSamples(gesture: ZPetGesture, voice: ZPetVoice, parts: { readonly voice: boolean; readonly motors: boolean }): Float32Array {
  const key = [gesture, voice.pitch ?? 0, voice.pace ?? 1, voice.grain ?? 1, parts.voice, parts.motors].join(':');
  let out = made.get(key);
  if (!out) {
    const said = parts.voice ? zPetSpeech(gesture, voice) : new Float32Array(), moved = parts.motors ? zPetServos(gesture, voice) : new Float32Array();
    out = new Float32Array(Math.max(said.length, moved.length));
    said.forEach((value, i) => { out![i] = value * VOICE; });
    moved.forEach((value, i) => { out![i] = out![i]! + value * MOTORS; });
    // The gestures of one toy, a few times over: about a second each.
    if (made.size >= 40) made.delete(made.keys().next().value!);
    made.set(key, out);
  }
  return out;
}
