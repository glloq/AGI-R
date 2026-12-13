/*
 * The sample generator of ZzFX (Zuper Zmall Zound Zynth) v1.4.0 by Frank Force, adapted in
 * TypeScript for AGI-R (chantier audio v2, A3): the maths of `buildSamples` only. Its player, its
 * AudioContext and its mixing are not taken: the buffers it makes are played by `SoundPlayer`,
 * through the page's one context. Changes: a seeded random draw instead of `Math.random` (the same
 * parameters and seed always give the same samples), a sample rate passed in, named parameters.
 * https://github.com/KilledByAPixel/ZzFX
 *
 * ZzFX MIT License
 *
 * Copyright (c) 2019 - Frank Force
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/**
 * The 20 parameters of a ZzFX sound, in ZzFX's order (a sound written for ZzFX pastes as is):
 * volume, randomness, frequency (Hz), attack, sustain, release (s), shape (0 sine, 1 triangle,
 * 2 saw, 3 tan, 4 noise, 5 square), shape curve, slide, delta slide, pitch jump (Hz), pitch jump
 * time (s), repeat time (s), noise, modulation (Hz), bit crush, delay (s), sustain volume, decay
 * (s), tremolo, filter (Hz: > 0 high-pass, < 0 low-pass, as in ZzFX).
 */
export const ZZFX_PARAMS = [
  'volume', 'randomness', 'frequency', 'attack', 'sustain', 'release', 'shape', 'shapeCurve', 'slide', 'deltaSlide',
  'pitchJump', 'pitchJumpTime', 'repeatTime', 'noise', 'modulation', 'bitCrush', 'delay', 'sustainVolume', 'decay', 'tremolo', 'filter',
] as const;
export type ZzfxParam = typeof ZZFX_PARAMS[number];

/** ZzFX's defaults, in the same order: a missing parameter takes its default. */
export const ZZFX_DEFAULTS: readonly number[] = [1, 0.05, 220, 0, 0, 0.1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];

/** The longest sound generated (s): a buffer of a few seconds at most, whatever the parameters. */
export const ZZFX_MAX_SECONDS = 4;

/** Rate of the generated samples (Hz): half of 44,1 kHz, half the memory; the browser resamples. */
export const ZZFX_RATE = 22050;

/** A small seeded draw (mulberry32): 0 ≤ x < 1, the same sequence for the same seed. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** The value of parameter `index` of `params`, or its default. */
const param = (params: readonly (number | null | undefined)[], index: number) => {
  const value = params[index];
  return typeof value === 'number' && Number.isFinite(value) ? value : ZZFX_DEFAULTS[index]!;
};

/** Length in samples of a sound, without generating it (the cache's estimate). */
export function zzfxLength(params: readonly (number | null | undefined)[], sampleRate = ZZFX_RATE) {
  const attack = param(params, 3) * sampleRate || 9;
  const seconds = attack / sampleRate + param(params, 18) + param(params, 4) + param(params, 5) + param(params, 16);
  return Math.max(0, Math.min(ZZFX_MAX_SECONDS, seconds) * sampleRate | 0);
}

/**
 * The samples of a ZzFX sound (mono, −1 to 1), the same for the same parameters, seed and rate.
 * `into` is reused when long enough (no allocation for a sound made again in the Lab).
 */
export function zzfxSamples(params: readonly (number | null | undefined)[], seed = 1, sampleRate = ZZFX_RATE, into?: Float32Array): Float32Array {
  const random = seededRandom(seed);
  const PI2 = Math.PI * 2;
  const abs = Math.abs;
  const sign = (value: number) => value < 0 ? -1 : 1;
  const volume = param(params, 0);
  const randomness = param(params, 1);
  let frequency = param(params, 2);
  let attack = param(params, 3);
  let sustain = param(params, 4);
  let release = param(params, 5);
  const shape = param(params, 6);
  const shapeCurve = param(params, 7);
  let slide = param(params, 8);
  let deltaSlide = param(params, 9);
  let pitchJump = param(params, 10);
  let pitchJumpTime = param(params, 11);
  let repeatTime = param(params, 12);
  const noise = param(params, 13);
  let modulation = param(params, 14);
  const bitCrush = param(params, 15);
  let delay = param(params, 16);
  const sustainVolume = param(params, 17);
  let decay = param(params, 18);
  const tremolo = param(params, 19);
  const filter = param(params, 20);

  const startSlide = slide *= 500 * PI2 / sampleRate / sampleRate;
  let startFrequency = frequency *= (1 + randomness * 2 * random() - randomness) * PI2 / sampleRate;
  let modOffset = 0;
  let repeat = 0;
  let crush = 0;
  let jump = 1;
  let t = 0;
  let s = 0;
  let f: number;

  // Biquad low-pass or high-pass filter.
  const quality = 2;
  const w = PI2 * abs(filter) * 2 / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / 2 / quality;
  const a0 = 1 + alpha;
  const a1 = -2 * cos / a0;
  const a2 = (1 - alpha) / a0;
  const b0 = (1 + sign(filter) * cos) / 2 / a0;
  const b1 = -(sign(filter) + cos) / a0;
  const b2 = b0;
  let x2 = 0, x1 = 0, y2 = 0, y1 = 0;

  // Scale by sample rate; no pop when the attack is 0.
  attack = attack * sampleRate || 9;
  decay *= sampleRate;
  sustain *= sampleRate;
  release *= sampleRate;
  delay *= sampleRate;
  deltaSlide *= 500 * PI2 / sampleRate ** 3;
  modulation *= PI2 / sampleRate;
  pitchJump *= PI2 / sampleRate;
  pitchJumpTime *= sampleRate;
  repeatTime = repeatTime * sampleRate | 0;

  const full = attack + decay + sustain + release + delay | 0;
  const length = Math.max(0, Math.min(full, ZZFX_MAX_SECONDS * sampleRate | 0));
  const b = into && into.length >= length ? into.subarray(0, length) : new Float32Array(length);
  const crushEvery = bitCrush * 100 | 0;
  for (let i = 0; i < length; b[i++] = s * volume) {
    if (!(++crush % crushEvery)) {
      s = shape ? shape > 1 ? shape > 2 ? shape > 3 ? shape > 4
        ? (t / PI2 % 1 < shapeCurve / 2 ? 1 : -1)
        : Math.sin(t ** 3)
        : Math.max(Math.min(Math.tan(t), 1), -1)
        : 1 - (2 * t / PI2 % 2 + 2) % 2
        : 1 - 4 * abs(Math.round(t / PI2) - t / PI2)
        : Math.sin(t);

      s = (repeatTime ? 1 - tremolo + tremolo * Math.sin(PI2 * i / repeatTime) : 1) *
        (shape > 4 ? s : sign(s) * abs(s) ** shapeCurve) *
        (i < attack ? i / attack
          : i < attack + decay ? 1 - ((i - attack) / decay) * (1 - sustainVolume)
            : i < attack + decay + sustain ? sustainVolume
              : i < full - delay ? (full - i - delay) / release * sustainVolume
                : 0);

      s = delay ? s / 2 + (delay > i ? 0 : (i < full - delay ? 1 : (full - i) / delay) * b[i - delay | 0]! / 2 / volume) : s;

      if (filter) s = y1 = b2 * x2 + b1 * (x2 = x1) + b0 * (x1 = s) - a2 * y2 - a1 * (y2 = y1);
    }

    f = (frequency += slide += deltaSlide) * Math.cos(modulation * modOffset++);
    t += f + f * noise * (i * i * PI2 % 2 - 1);

    if (jump && ++jump > pitchJumpTime) {
      frequency += pitchJump;
      startFrequency += pitchJump;
      jump = 0;
    }

    if (repeatTime && !(++repeat % repeatTime)) {
      frequency = startFrequency;
      slide = startSlide;
      jump ||= 1;
    }
  }
  return b;
}
