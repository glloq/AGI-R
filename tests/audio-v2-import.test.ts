import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { oggCrc, oggOpus, opusHead } from '../src/apps/sound-editor/audio-import/ogg-opus';
import { audibleRange, mixToMono, peak, suggestRate, treat, wavFile, DEFAULT_TREATMENT } from '../src/apps/sound-editor/audio-import/process';
import { toBase64 } from '../src/apps/sound-editor/audio-import/encode';
import { fromBase64 } from '../src/audio/sample-decode';
import { seededRandom } from '../src/audio/zzfx';
import { base64Bytes } from '../src/content/sound-files';

/** Pages of an Ogg stream: header fields, and the CRC computed with its own field zeroed. */
function pages(bytes: Uint8Array) {
  const found: { flags: number; granule: bigint; sequence: number; crc: number; computed: number; packets: number }[] = [];
  let at = 0;
  while (at < bytes.length) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + at);
    expect(String.fromCharCode(...bytes.subarray(at, at + 4))).toBe('OggS');
    const count = bytes[at + 26]!;
    const table = bytes.subarray(at + 27, at + 27 + count);
    const length = 27 + count + table.reduce((sum, value) => sum + value, 0);
    const page = bytes.slice(at, at + length);
    page.fill(0, 22, 26);
    found.push({ flags: bytes[at + 5]!, granule: view.getBigInt64(6, true), sequence: view.getUint32(18, true), crc: view.getUint32(22, true), computed: oggCrc(page), packets: [...table].filter(value => value < 255).length });
    at += length;
  }
  return found;
}

it('A4 : le CRC Ogg est celui d’un fichier écrit par ffmpeg (libopus)', () => {
  const file = new Uint8Array(readFileSync('tests/fixtures/sounds/tone-ffmpeg.ogg'));
  const read = pages(file);
  expect(read.length).toBeGreaterThanOrEqual(3);
  for (const page of read) expect(page.computed).toBe(page.crc);
});

it('A4 : l’écrivain Ogg Opus : en-têtes, pages de 255 segments au plus, granule final = pré-saut + longueur', () => {
  const packets = Array.from({ length: 400 }, (_, index) => ({ data: new Uint8Array(30 + (index % 7)).fill(index % 251), samples: 2880 }));
  const file = oggOpus(packets, 312, 48000, 400 * 2880 - 1000);
  const read = pages(file);
  expect(read[0]!.flags).toBe(0x02);
  expect(String.fromCharCode(...file.subarray(28, 36))).toBe('OpusHead');
  expect(read.at(-1)!.flags).toBe(0x04);
  expect(read.at(-1)!.granule).toBe(BigInt(312 + 400 * 2880 - 1000));
  expect(read.map(page => page.sequence)).toEqual(read.map((_, index) => index));
  for (const page of read) expect(page.computed).toBe(page.crc);
  expect(read.slice(2).reduce((sum, page) => sum + page.packets, 0)).toBe(400);
  // Granules grow page after page.
  const granules = read.slice(2).map(page => page.granule);
  expect([...granules].sort((a, b) => (a < b ? -1 : 1))).toEqual(granules);
  expect(new DataView(opusHead(312, 44100).buffer).getUint16(10, true)).toBe(312);
});

it('A4 : traitements non destructifs : silences, normalisation, fondus, mono', () => {
  const rate = 8000;
  const samples = new Float32Array(rate);
  for (let index = 2000; index < 6000; index++) samples[index] = Math.sin(index / 5) * 0.25;
  const copy = samples.slice();
  const out = treat(samples, rate, DEFAULT_TREATMENT);
  expect(samples).toEqual(copy);
  expect(out.length).toBeGreaterThan(4000);
  expect(out.length).toBeLessThan(4200);
  expect(peak(out)).toBeCloseTo(10 ** (-1 / 20), 2);
  expect(out[0]).toBe(0);
  expect(Math.abs(out.at(-1)!)).toBeLessThan(0.01);
  expect(audibleRange(new Float32Array(10), -50)).toEqual([0, 0]);
  expect(mixToMono([new Float32Array([1, 0]), new Float32Array([0, 1])])).toEqual(new Float32Array([0.5, 0.5]));
});

it('A4 : fréquence conseillée selon le contenu (12 à 48 kHz)', () => {
  const tone = (hz: number) => Float32Array.from({ length: 48000 }, (_, index) => Math.sin(2 * Math.PI * hz * index / 48000));
  expect(suggestRate(tone(100), 48000)).toBe(12000);
  expect(suggestRate(tone(3000), 48000)).toBe(16000);
  expect(suggestRate(tone(8000), 48000)).toBeGreaterThanOrEqual(44100);
  const draw = seededRandom(5);
  const noise = Float32Array.from({ length: 48000 }, () => draw() * 2 - 1);
  expect(suggestRate(noise, 48000)).toBe(48000);
});

it('A4 : WAV de secours, base64 aller-retour et taille annoncée', () => {
  const wav = wavFile(new Float32Array([0, 0.5, -0.5, 1]), 16000);
  expect(wav.length).toBe(44 + 8);
  expect(new DataView(wav.buffer).getUint32(24, true)).toBe(16000);
  const bytes = new Uint8Array(70000).map((_, index) => index * 7);
  const text = toBase64(bytes);
  expect(fromBase64(text)).toEqual(bytes);
  expect(base64Bytes(text)).toBe(bytes.length);
});
