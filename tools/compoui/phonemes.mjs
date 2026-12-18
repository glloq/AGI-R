// Lab research only. Run: node tools/compoui/phonemes.mjs /tmp/agi-r-parle
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZZFX_RATE as rate, zzfxSamples } from '../../src/audio/zzfx.ts';

const dir = process.argv[2];
if (!dir) throw Error('Indiquer un dossier de sortie.');
mkdirSync(dir, { recursive: true });

// Rounded starting points for an artificial character, not measured French references.
const vowels = {
  a: [700, 1450, 2500], i: [290, 2300, 3000], ou: [320, 760, 2350], u: [300, 1750, 2250],
};
const consonants = {
  s: [0.09, 5200, 2600], ch: [0.105, 2900, 1350],
  p: [0.021, 950, 850], t: [0.024, 4700, 2200], k: [0.03, 2350, 1050],
};

function resonant(input, hz, width) {
  const r = Math.exp(-Math.PI * width / rate);
  const a = 2 * r * Math.cos(2 * Math.PI * hz / rate);
  const b = r * r;
  const feed = 1 - r;
  let previous = 0, prior = 0;
  return input.map(value => {
    const current = feed * value + a * previous - b * prior;
    prior = previous;
    previous = current;
    return current;
  });
}
function norm(input, peak) {
  let maximum = 0;
  for (const value of input) maximum = Math.max(maximum, Math.abs(value));
  if (!Number.isFinite(maximum) || maximum <= 0) throw Error('Signal muet ou invalide.');
  return input.map(value => value * (peak / maximum));
}
function native(name) {
  const { zzfx, seed } = speech.find(entry => entry.id === 'fr-' + name);
  return zzfxSamples(zzfx, seed);
}
function vowel(name, formants) {
  const params = [0.8, 0, 138, 0.008, 0.14, 0.035, 2, 1, -0.035];
  const [f1, f2, f3] = vowels[name];
  if (!formants) return native(name);
  const voice = zzfxSamples(params, 107);
  const one = resonant(voice, f1, 120), two = resonant(voice, f2, 195), three = resonant(voice, f3, 280);
  return norm(voice.map((_, n) => 0.48 * one[n] + 0.38 * two[n] + 0.14 * three[n]), 0.55);
}
function consonant(name, formants) {
  const [seconds, hz, width] = consonants[name];
  const params = [1, 0, 120, 0.003, seconds * 0.5, seconds * 0.5, 4, 1];
  if (!formants) return native(name);
  const noise = zzfxSamples(params, 2047);
  const peak = seconds > 0.05 ? 0.29 : 0.37;
  return norm(formants ? resonant(noise, hz, width) : noise, peak);
}
function concatenate(buffers) {
  const samples = new Float32Array(buffers.reduce((sum, buffer) => sum + buffer.length, 0));
  let offset = 0;
  for (const buffer of buffers) { samples.set(buffer, offset); offset += buffer.length; }
  return samples;
}
function wave(input) {
  const data = Buffer.alloc(44 + input.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(input.length * 2, 40);
  input.forEach((value, index) => {
    if (!Number.isFinite(value) || Math.abs(value) > 1) throw Error('Échantillon invalide.');
    data.writeInt16LE(Math.round(value * 32767), 44 + 2 * index);
  });
  return data;
}

const clips = Object.keys(vowels).map(name => [name, '', name]).concat(Object.keys(consonants).map(name => [name + 'a', name, 'a']));
let count = 0;
for (const formants of [false, true]) {
  const method = formants ? 'B-resonances' : 'A-zzfx';
  const audio = [];
  for (const [label, onset, nucleus] of clips) {
    const sound = concatenate(onset ? [consonant(onset, formants), vowel(nucleus, formants)] : [vowel(nucleus, formants)]);
    const name = `${method}-${label}.wav`;
    writeFileSync(join(dir, name), wave(sound));
    count++;
    audio.push(sound, new Float32Array(Math.round(rate / 3)));
  }
  writeFileSync(join(dir, method + '.wav'), wave(concatenate(audio)));
}
console.log(`${count} stimuli et 2 planches WAV, mono ${rate} Hz, dans ${dir}.`);

// Fixed permutation, key separate from the tracks. Compare the same items in A and B.
const order = [6, 3, 5, 1, 8, 4, 2, 7];
for (const formants of [false, true]) {
  const sequence = order.flatMap(index => {
    const [, onset, nucleus] = clips[index];
    const sound = concatenate(onset ? [consonant(onset, formants), vowel(nucleus, formants)] : [vowel(nucleus, formants)]);
    return [norm(sound, .5), new Float32Array(rate)];
  });
  writeFileSync(join(dir, formants ? 'blind-B.wav' : 'blind-A.wav'), wave(concatenate(sequence)));
}
writeFileSync(join(dir, 'key.txt'), order.map(index => clips[index][0]).join(' '));

// Sign changes per second are a rough brightness indicator, not an intelligibility score.
for (const { label, zzfx, seed } of speech) {
  const pcm = zzfxSamples(zzfx, seed);
  const crossings = pcm.reduce((sum, x, i) => sum + Number(i > 0 && (pcm[i - 1] < 0) !== (x < 0)), 0);
  console.log(label, Math.round(1000 * pcm.length / rate), 'ms, crête', Math.max(...pcm.map(Math.abs)).toFixed(3),
    Math.round(crossings * rate / pcm.length), 'passages par zéro/s', Buffer.byteLength(JSON.stringify({ zzfx, seed })), 'octets');
}
