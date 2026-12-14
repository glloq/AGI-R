/**
 * Decoding of the level's imported sound files (chantier audio v2, A4), loaded with the first level
 * that has one: the browser decodes (Opus, MP3, WAV), nothing of an encoder is in the game. A file
 * with a `rate` below the decoder's is resampled once (an offline context filters as it resamples):
 * a quarter of the memory at 12 kHz instead of 48 kHz, paid once at the level's start.
 */
export interface DecodableFile { readonly data: string; readonly rate?: number }

/** The bytes of a base64 text. */
export function fromBase64(data: string): Uint8Array<ArrayBuffer> {
  const text = atob(data);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index++) bytes[index] = text.charCodeAt(index);
  return bytes;
}

type Offline = new (channels: number, length: number, rate: number) => OfflineAudioContext;
const offlineClass = () => (globalThis as { OfflineAudioContext?: Offline }).OfflineAudioContext;

/** A file decoded, mono, at its `rate` when it asks for less than the decoder gives. */
export async function decodeSoundFile(file: DecodableFile, live?: BaseAudioContext): Promise<AudioBuffer | undefined> {
  const Offline = offlineClass();
  // Before any gesture an offline context decodes as well as a live one.
  const decoder = live ?? (Offline ? new Offline(1, 1, file.rate ?? 48000) : undefined);
  if (!decoder) return undefined;
  const decoded = await decoder.decodeAudioData(fromBase64(file.data).buffer);
  const rate = Math.min(file.rate ?? decoded.sampleRate, decoded.sampleRate);
  if (rate === decoded.sampleRate && decoded.numberOfChannels === 1) return decoded;
  if (!Offline) return decoded;
  // Resampled and mixed to mono in one pass: the offline context's one channel takes the mix.
  const render = new Offline(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const source = render.createBufferSource();
  source.buffer = decoded;
  source.connect(render.destination);
  source.start();
  return render.startRendering();
}
