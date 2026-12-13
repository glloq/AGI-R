import { oggOpus, type OpusPacket } from './ogg-opus';
import { wavFile } from './process';
import type { SoundFileMime } from '../../../content/sound-files';

/**
 * Encoding of an imported sound (chantier audio v2, A4), Lab only. In order of preference:
 * WebCodecs' Opus encoder (native, faster than real time) written in Ogg; the MediaRecorder (Opus
 * in WebM, in real time); a 16-bit WAV at the chosen rate. No encoder ever reaches the game.
 */
export const ENCODING_PROFILES = [
  { id: 'radio', label: 'Radio dégradée', bitrate: 12000 },
  { id: 'voix', label: 'Voix', bitrate: 16000 },
  { id: 'standard', label: 'Standard', bitrate: 24000 },
  { id: 'mecanique', label: 'Mécanique', bitrate: 32000 },
  { id: 'impacts', label: 'Impacts détaillés', bitrate: 48000 },
  { id: 'musique', label: 'Musique', bitrate: 80000 },
] as const;
export type EncodingProfile = typeof ENCODING_PROFILES[number]['id'];

export interface Encoded { readonly bytes: Uint8Array; readonly mime: SoundFileMime; readonly encoder: 'webcodecs' | 'mediarecorder' | 'wav' }

const OPUS_RATE = 48000;

/** Opus through WebCodecs into Ogg, or undefined when the browser has no such encoder. */
export async function encodeOpusWebCodecs(samples: Float32Array, rate: number, bitrate: number): Promise<Uint8Array | undefined> {
  const Encoder = (globalThis as { AudioEncoder?: typeof AudioEncoder }).AudioEncoder;
  const Data = (globalThis as { AudioData?: typeof AudioData }).AudioData;
  if (!Encoder || !Data || rate !== OPUS_RATE) return undefined;
  const config: AudioEncoderConfig = { codec: 'opus', sampleRate: OPUS_RATE, numberOfChannels: 1, bitrate, bitrateMode: 'variable', opus: { frameDuration: 60000, application: 'audio' } as OpusEncoderConfig };
  if (!(await Encoder.isConfigSupported(config)).supported) return undefined;
  const packets: OpusPacket[] = [];
  let preSkip = 312;
  let failed: unknown;
  const encoder = new Encoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push({ data, samples: Math.round((chunk.duration ?? 60000) * OPUS_RATE / 1e6) });
      const description = meta?.decoderConfig?.description;
      if (description) {
        const head = ArrayBuffer.isView(description) ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength) : new Uint8Array(description);
        // An OpusHead from the encoder gives its own pre-skip.
        if (head.length >= 12 && String.fromCharCode(...head.subarray(0, 8)) === 'OpusHead') preSkip = head[10]! | head[11]! << 8;
      }
    },
    error: error => { failed = error; },
  });
  encoder.configure(config);
  const block = OPUS_RATE;
  for (let at = 0; at < samples.length; at += block) {
    const part = samples.subarray(at, Math.min(samples.length, at + block));
    const data = new Data({ format: 'f32', sampleRate: OPUS_RATE, numberOfChannels: 1, numberOfFrames: part.length, timestamp: Math.round(at / OPUS_RATE * 1e6), data: part.slice() });
    encoder.encode(data);
    data.close();
  }
  await encoder.flush();
  encoder.close();
  if (failed || !packets.length) return undefined;
  return oggOpus(packets, preSkip, rate, samples.length);
}

/** Opus in WebM through the MediaRecorder, played in real time into it (the fallback of browsers without WebCodecs). */
export async function encodeOpusRecorder(samples: Float32Array, rate: number, bitrate: number): Promise<Uint8Array | undefined> {
  const Recorder = (globalThis as { MediaRecorder?: typeof MediaRecorder }).MediaRecorder;
  const Context = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Recorder || !Context || !Recorder.isTypeSupported('audio/webm;codecs=opus')) return undefined;
  const context = new Context({ sampleRate: rate });
  try {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const sink = context.createMediaStreamDestination();
    source.connect(sink);
    const recorder = new Recorder(sink.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: bitrate });
    const parts: Blob[] = [];
    recorder.ondataavailable = event => parts.push(event.data);
    const stopped = new Promise<void>(resolve => { recorder.onstop = () => resolve(); });
    recorder.start();
    source.start();
    await new Promise<void>(resolve => { source.onended = () => resolve(); });
    recorder.stop();
    await stopped;
    return new Uint8Array(await new Blob(parts).arrayBuffer());
  } finally {
    void context.close();
  }
}

/** The best encoding this browser offers for `samples` at `rate` (48 kHz for Opus). */
export async function encodeSound(samples48k: Float32Array, bitrate: number, wav?: { samples: Float32Array; rate: number }): Promise<Encoded> {
  const ogg = await encodeOpusWebCodecs(samples48k, OPUS_RATE, bitrate).catch(() => undefined);
  if (ogg) return { bytes: ogg, mime: 'audio/ogg', encoder: 'webcodecs' };
  const webm = await encodeOpusRecorder(samples48k, OPUS_RATE, bitrate).catch(() => undefined);
  if (webm) return { bytes: webm, mime: 'audio/webm', encoder: 'mediarecorder' };
  const fallback = wav ?? { samples: samples48k, rate: OPUS_RATE };
  return { bytes: wavFile(fallback.samples, fallback.rate), mime: 'audio/wav', encoder: 'wav' };
}

/** Base64 of bytes, in pieces (a large file would overflow `String.fromCharCode(...)`). */
export function toBase64(bytes: Uint8Array) {
  let text = '';
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

/** SHA-256 of bytes in hex (the id of a file, the detection of an original imported twice). */
export async function sha256(bytes: Uint8Array) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  return [...digest].map(value => value.toString(16).padStart(2, '0')).join('');
}
