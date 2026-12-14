/**
 * Treatments of an imported sound (chantier audio v2, A4), Lab only, on mono samples: cut,
 * silences, normalisation, anti-click fades, the rate the game may decode at, and a WAV writer for
 * the browsers without an Opus encoder. Pure: the original stays as it was (non-destructive).
 */
export interface Treatment {
  /** Kept part (s). */
  readonly start: number;
  readonly end: number;
  /** Silences below `silenceDb` at both ends removed. */
  readonly trimSilence: boolean;
  readonly silenceDb: number;
  /** Peak brought to this level (dBFS), or left as it is. */
  readonly normalizeDb: number | undefined;
  /** Fades at both ends (ms): 5 ms at least avoid a click. */
  readonly fadeInMs: number;
  readonly fadeOutMs: number;
}

export const DEFAULT_TREATMENT: Treatment = { start: 0, end: Infinity, trimSilence: true, silenceDb: -50, normalizeDb: -1, fadeInMs: 5, fadeOutMs: 10 };

/** Every channel averaged into one (A4: mono for the spatialised sources). */
export function mixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0]!;
  const length = Math.min(...channels.map(channel => channel.length));
  const out = new Float32Array(length);
  for (const channel of channels) for (let index = 0; index < length; index++) out[index]! += channel[index]! / channels.length;
  return out;
}

export const dbToLinear = (db: number) => 10 ** (db / 20);

/** The part of `samples` louder than `db`: first and last sample above it (none: empty). */
export function audibleRange(samples: Float32Array, db: number): [number, number] {
  const floor = dbToLinear(db);
  let first = 0;
  while (first < samples.length && Math.abs(samples[first]!) < floor) first++;
  let last = samples.length - 1;
  while (last > first && Math.abs(samples[last]!) < floor) last--;
  return first >= samples.length ? [0, 0] : [first, last + 1];
}

export function peak(samples: Float32Array) {
  let top = 0;
  for (const value of samples) top = Math.max(top, Math.abs(value));
  return top;
}

/** The treated copy of `samples` (rate `rate`). */
export function treat(samples: Float32Array, rate: number, treatment: Treatment): Float32Array {
  let from = Math.max(0, Math.floor(treatment.start * rate));
  let to = Math.min(samples.length, Number.isFinite(treatment.end) ? Math.ceil(treatment.end * rate) : samples.length);
  if (treatment.trimSilence) {
    const [first, last] = audibleRange(samples.subarray(from, to), treatment.silenceDb);
    // A few ms kept round the sound: its attack and its tail are not cut sharp.
    const margin = Math.round(rate * 0.004);
    to = Math.min(to, from + last + margin);
    from = Math.max(from, from + first - margin);
  }
  const out = samples.slice(from, Math.max(from, to));
  if (treatment.normalizeDb !== undefined) {
    const top = peak(out);
    if (top > 0) {
      const gain = dbToLinear(treatment.normalizeDb) / top;
      for (let index = 0; index < out.length; index++) out[index]! *= gain;
    }
  }
  const fadeIn = Math.min(out.length, Math.round(treatment.fadeInMs / 1000 * rate));
  for (let index = 0; index < fadeIn; index++) out[index]! *= index / fadeIn;
  const fadeOut = Math.min(out.length, Math.round(treatment.fadeOutMs / 1000 * rate));
  for (let index = 0; index < fadeOut; index++) out[out.length - 1 - index]! *= index / fadeOut;
  return out;
}

/**
 * The lowest rate that keeps what is heard of `samples` (A4: adaptive PCM, 12 to 48 kHz): the share
 * of the energy of the first difference (a rising slope, the highs) tells how much lies above each
 * band. A first estimate the author can change, measured in the import dialog.
 */
export function suggestRate(samples: Float32Array, rate: number): number {
  let total = 0;
  let high = 0;
  let previous = 0;
  for (const value of samples) {
    total += value * value;
    const slope = value - previous;
    high += slope * slope;
    previous = value;
  }
  if (!total) return 12000;
  // A pure tone at f has slope energy (2 sin(π f / rate))² of its energy: the ratio says where it sits.
  const ratio = high / total;
  const frequency = rate / Math.PI * Math.asin(Math.min(1, Math.sqrt(ratio) / 2));
  // Nyquist above the centre of the energy with room for its spread: twice and a half.
  const needed = frequency * 2.5 * 2;
  for (const candidate of [12000, 16000, 22050, 24000, 32000, 44100, 48000]) if (candidate >= needed && candidate <= rate) return candidate;
  return Math.min(48000, rate);
}

/** A 16-bit PCM WAV file of mono `samples` (the encoder of last resort). */
export function wavFile(samples: Float32Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => { for (let index = 0; index < value.length; index++) out[at + index] = value.charCodeAt(index); };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, index) => view.setInt16(44 + index * 2, Math.max(-1, Math.min(1, value)) * 0x7fff, true));
  return out;
}
